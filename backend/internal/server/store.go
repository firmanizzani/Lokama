package server

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var errConflict = errors.New("state conflict")
var errInvestorSignupUnavailable = errors.New("investor signup unavailable")
var errInvestorEmailUnconfirmed = errors.New("investor email unconfirmed")

type businessInput struct {
	Name        string `json:"name"`
	City        string `json:"city"`
	Description string `json:"description"`
	Producer    bool   `json:"supplies_products"`
	Retailer    bool   `json:"accepts_consignment"`
}

type businessCreationInput struct {
	businessInput
	businessContactInput
	Category            string   `json:"category,omitempty"`
	PublicStreetAddress string   `json:"public_street_address,omitempty"`
	StreetAddress       string   `json:"street_address,omitempty"`
	Latitude            *float64 `json:"public_latitude,omitempty"`
	Longitude           *float64 `json:"public_longitude,omitempty"`
}

type publicBusiness struct {
	PublicStreetAddress string  `json:"public_street_address,omitempty"`
	Slug                string  `json:"slug"`
	Category            string  `json:"category"`
	ImageID             *string `json:"image_id,omitempty"`
	ImageURL            string  `json:"image_url,omitempty"`
	businessInput
}

type directoryBusiness struct {
	publicBusiness
	ProductCount       int       `json:"product_count"`
	PartnerCount       int       `json:"partner_count"`
	OpenForPartnership bool      `json:"open_for_partnership"`
	CreatedAt          time.Time `json:"created_at"`
	DistanceKm         *float64  `json:"distance_km,omitempty"`
}

type business struct {
	publicBusiness
	businessContact
	PhoneVisibility      string   `json:"owner_phone_visibility"`
	StreetAddress        string   `json:"street_address,omitempty"`
	ID                   string   `json:"id"`
	Visibility           string   `json:"visibility"`
	Latitude             *float64 `json:"public_latitude"`
	Longitude            *float64 `json:"public_longitude"`
	PaymentBankName      string   `json:"payment_bank_name"`
	PaymentAccountNumber string   `json:"payment_account_number"`
	PaymentAccountHolder string   `json:"payment_account_holder"`
	QrisMerchantID       string   `json:"qris_merchant_id"`
	Version              int64    `json:"version"`
}

type account struct {
	identity
	Role       string    `json:"role"`
	Status     string    `json:"status"`
	BusinessID *string   `json:"-"`
	Business   *business `json:"business"`
}

type store struct{ pool *pgxpool.Pool }

const publicColumns = `b.slug, b.name, b.city, b.description, b.supplies_products, b.accepts_consignment, b.category, b.image_id, b.public_street_address`
const businessColumns = publicColumns + `, b.id::text, b.visibility, b.version, b.public_latitude, b.public_longitude, b.street_address, b.owner_name, b.owner_phone, b.owner_phone_visibility, b.payment_bank_name, b.payment_account_number, b.payment_account_holder, b.qris_merchant_id`

func (b *publicBusiness) fields() []any {
	return []any{&b.Slug, &b.Name, &b.City, &b.Description, &b.Producer, &b.Retailer, &b.Category, &b.ImageID, &b.PublicStreetAddress}
}

func (b *business) fields() []any {
	return append(b.publicBusiness.fields(), &b.ID, &b.Visibility, &b.Version, &b.Latitude, &b.Longitude, &b.StreetAddress, &b.OwnerName, &b.OwnerPhone, &b.PhoneVisibility, &b.PaymentBankName, &b.PaymentAccountNumber, &b.PaymentAccountHolder, &b.QrisMerchantID)
}

func (s store) account(ctx context.Context, user identity, sandboxEnabled bool) (account, error) {
	a := account{identity: user}
	syncEmail := func() {
		if email := strings.TrimSpace(user.Email); email != "" {
			_, _ = s.pool.Exec(ctx, `UPDATE lokama.profiles SET email=$2 WHERE user_id=$1::uuid AND email<>$2`, user.ID, email)
		}
	}
	read := func() error {
		return s.pool.QueryRow(ctx, accountLookup, user.ID).Scan(&a.Role, &a.Status, &a.BusinessID)
	}
	if err := read(); !errors.Is(err, pgx.ErrNoRows) {
		if err == nil {
			syncEmail()
		}
		return a, err
	}
	query := `INSERT INTO lokama.profiles (user_id) VALUES ($1::uuid) ON CONFLICT DO NOTHING`
	if user.investorSignup {
		if !sandboxEnabled {
			return a, errInvestorSignupUnavailable
		}
		if !user.emailConfirmed {
			return a, errInvestorEmailUnconfirmed
		}
		query = `SELECT lokama.register_sandbox_investor($1::uuid)`
	} else if sandboxEnabled {
		query = `SELECT lokama.register_sandbox_business_manager($1::uuid)`
	}
	_, err := s.pool.Exec(ctx, query, user.ID)
	if err != nil {
		return a, err
	}
	err = read()
	if err == nil {
		syncEmail()
	}
	return a, err
}

const accountLookup = `SELECT p.role, p.status, b.id::text
FROM lokama.profiles p LEFT JOIN lokama.businesses b ON b.owner_id=p.user_id
WHERE p.user_id=$1::uuid`

func (s store) ownedBusiness(ctx context.Context, ownerID string) (*business, error) {
	var b business
	err := s.pool.QueryRow(ctx, `SELECT `+businessColumns+` FROM lokama.businesses b WHERE b.owner_id = $1::uuid`, ownerID).Scan(b.fields()...)
	return &b, err
}

func (s store) createBusiness(ctx context.Context, ownerID, key string, input businessCreationInput) (*business, error) {
	payload, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	hash := sha256.Sum256(payload)
	var b business
	err = s.pool.QueryRow(ctx, `INSERT INTO lokama.businesses AS b
		(owner_id, slug, name, city, description, supplies_products, accepts_consignment, creation_key, creation_hash, street_address, public_latitude, public_longitude, owner_name, owner_phone, owner_phone_visibility, public_street_address, category)
		VALUES ($1::uuid, 'usaha-' || gen_random_uuid()::text, $2, $3, $4, $5, $6, $7::uuid, $8, $9, $10, $11, COALESCE($12,''), COALESCE($13,''), COALESCE($14,'partners'), $15, COALESCE(NULLIF($16,''), 'lainnya'))
		ON CONFLICT (owner_id) DO NOTHING RETURNING `+businessColumns,
		ownerID, input.Name, input.City, input.Description, input.Producer, input.Retailer, key, hash[:], input.StreetAddress, input.Latitude, input.Longitude, input.OwnerName, input.OwnerPhone, input.PhoneVisibility, input.PublicStreetAddress, input.Category).Scan(b.fields()...)
	if !errors.Is(err, pgx.ErrNoRows) {
		return &b, err
	}
	err = s.pool.QueryRow(ctx, `SELECT `+businessColumns+` FROM lokama.businesses b
		WHERE b.owner_id = $1::uuid AND b.creation_key = $2::uuid AND b.creation_hash = $3`, ownerID, key, hash[:]).Scan(b.fields()...)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errConflict
	}
	return &b, err
}

func (s store) publishBusiness(ctx context.Context, ownerID string, version int64) (*business, error) {
	var b business
	err := s.pool.QueryRow(ctx, `UPDATE lokama.businesses AS b SET visibility = 'public', version = version + 1
		WHERE owner_id = $1::uuid AND version = $2 AND visibility = 'private' RETURNING `+businessColumns,
		ownerID, version).Scan(b.fields()...)
	return &b, err
}

const directoryTable = ` FROM lokama.businesses b JOIN lokama.profiles p ON p.user_id = b.owner_id
	WHERE b.visibility = 'public' AND p.status = 'active'`

type businessDetail struct {
	publicBusiness
	businessContact
	Latitude  *float64 `json:"public_latitude"`
	Longitude *float64 `json:"public_longitude"`
}

func (s store) detail(ctx context.Context, slug string) (businessDetail, error) {
	var b businessDetail
	err := s.pool.QueryRow(ctx, `SELECT `+publicColumns+`, b.owner_name,
 CASE WHEN b.owner_phone_visibility='public' THEN b.owner_phone ELSE '' END, b.public_latitude, b.public_longitude`+directoryTable+` AND b.slug = $1`, slug).
		Scan(append(b.fields(), &b.OwnerName, &b.OwnerPhone, &b.Latitude, &b.Longitude)...)
	return b, err
}

const directoryFilter = ` AND ($1 = '' OR strpos(lower(b.name),lower($1)) > 0 OR strpos(lower(b.city),lower($1)) > 0
 OR EXISTS (SELECT 1 FROM lokama.products p WHERE p.business_id=b.id AND p.visibility='public' AND NOT p.archived
 AND strpos(lower(p.name),lower($1)) > 0))
 AND ($2 = '' OR lower(b.city) = lower($2))
 AND ($3 = '' OR ($3 = 'producer' AND b.supplies_products) OR ($3 = 'retailer' AND b.accepts_consignment))
 AND ($4 = '' OR b.category=$4)`

func (s store) directory(ctx context.Context, q, city, position, category, after, sort string, lat, lng *float64, limit int) ([]directoryBusiness, error) {
	baseSelect := `SELECT ` + publicColumns + `,
 (SELECT count(*) FROM lokama.products item WHERE item.business_id=b.id AND item.visibility='public' AND NOT item.archived) AS product_count,
 (SELECT count(DISTINCT other.id) FROM lokama.partnerships k
  JOIN lokama.businesses other ON other.id=CASE WHEN k.producer_id=b.id THEN k.retailer_id ELSE k.producer_id END
  JOIN lokama.profiles owner ON owner.user_id=other.owner_id
  WHERE (k.producer_id=b.id OR k.retailer_id=b.id) AND k.status='active' AND other.visibility='public' AND owner.status='active') AS partner_count,
 EXISTS(SELECT 1 FROM lokama.partnership_opportunities o WHERE o.business_id=b.id AND o.status='published') AS open_for_partnership,
 b.created_at`

	var (
		rows pgx.Rows
		err  error
	)
	if sort == "nearest" && lat != nil && lng != nil {
		const distanceExpr = `CASE WHEN b.public_latitude IS NOT NULL AND b.public_longitude IS NOT NULL THEN
  6371.0 * 2.0 * asin(sqrt(LEAST(1.0,
   power(sin(radians(b.public_latitude - $7) / 2.0), 2) +
   cos(radians($7)) * cos(radians(b.public_latitude)) *
   power(sin(radians(b.public_longitude - $8) / 2.0), 2))))
 ELSE NULL END`
		rows, err = s.pool.Query(ctx, `WITH ranked AS (`+baseSelect+`, `+distanceExpr+` AS distance_km`+directoryTable+directoryFilter+`)
 SELECT slug, name, city, description, supplies_products, accepts_consignment, category, image_id, public_street_address,
  product_count, partner_count, open_for_partnership, created_at, distance_km
 FROM ranked
 WHERE ($5='' OR (COALESCE(distance_km, 1e9), lower(name), slug) > (SELECT COALESCE(distance_km, 1e9), lower(name), slug FROM ranked WHERE slug=$5))
 ORDER BY COALESCE(distance_km, 1e9), lower(name), slug
 LIMIT $6`,
			strings.TrimSpace(q), strings.TrimSpace(city), position, category, after, limit, *lat, *lng)
	} else {
		page := ` AND ($5='' OR (lower(b.name),b.slug) > (SELECT lower(name),slug FROM lokama.businesses WHERE slug=$5)) ORDER BY lower(b.name),b.slug LIMIT $6`
		if sort == "newest" {
			page = ` AND ($5='' OR (b.created_at,b.slug) < (SELECT created_at,slug FROM lokama.businesses WHERE slug=$5)) ORDER BY b.created_at DESC,b.slug DESC LIMIT $6`
		} else if sort == "oldest" {
			page = ` AND ($5='' OR (b.created_at,b.slug) > (SELECT created_at,slug FROM lokama.businesses WHERE slug=$5)) ORDER BY b.created_at ASC,b.slug ASC LIMIT $6`
		}
		rows, err = s.pool.Query(ctx, baseSelect+`, NULL::double precision AS distance_km`+directoryTable+directoryFilter+page,
			strings.TrimSpace(q), strings.TrimSpace(city), position, category, after, limit)
	}
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (directoryBusiness, error) {
		var b directoryBusiness
		err := row.Scan(append(b.fields(), &b.ProductCount, &b.PartnerCount, &b.OpenForPartnership, &b.CreatedAt, &b.DistanceKm)...)
		return b, err
	})
}
