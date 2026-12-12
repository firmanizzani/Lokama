package server

import (
	"errors"
	"regexp"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

type businessContact struct {
	OwnerName  string `json:"owner_name"`
	OwnerPhone string `json:"owner_phone,omitempty"`
}

type businessContactInput struct {
	OwnerName       *string `json:"owner_name"`
	OwnerPhone      *string `json:"owner_phone"`
	PhoneVisibility *string `json:"owner_phone_visibility"`
}

var contactPhonePattern = regexp.MustCompile(`^\+?[0-9][0-9 ()-]{5,28}[0-9]$`)
var normalizedContactPhonePattern = regexp.MustCompile(`^628[0-9]{5,10}$`)

func (input *businessContactInput) valid() bool {
	if input.OwnerName != nil {
		*input.OwnerName = strings.TrimSpace(*input.OwnerName)
		if !validLength(*input.OwnerName, 0, 90) {
			return false
		}
	}
	if input.OwnerPhone != nil {
		*input.OwnerPhone = strings.TrimSpace(*input.OwnerPhone)
		if *input.OwnerPhone != "" && !contactPhonePattern.MatchString(*input.OwnerPhone) {
			return false
		}
		*input.OwnerPhone = strings.NewReplacer("+", "", " ", "", "-", "", "(", "", ")", "").Replace(*input.OwnerPhone)
		if strings.HasPrefix(*input.OwnerPhone, "08") {
			*input.OwnerPhone = "62" + (*input.OwnerPhone)[1:]
		}
		if *input.OwnerPhone != "" && !normalizedContactPhonePattern.MatchString(*input.OwnerPhone) {
			return false
		}
	}
	if input.PhoneVisibility != nil && *input.PhoneVisibility != "public" && *input.PhoneVisibility != "partners" {
		return false
	}
	return true
}

// Contact fields are separate from directory and map projections. Only the
// public phone is returned anonymously; partner access requires an active agreement.
func (a api) businessContact(c fiber.Ctx) error {
	session := c.Locals("account").(account)
	slug := c.Params("slug")
	if len(slug) > 100 || !slugPattern.MatchString(slug) {
		return fail(c, 404, "NOT_FOUND", "Profil usaha tidak ditemukan.")
	}
	var result businessContact
	err := a.store.pool.QueryRow(c.Context(), `SELECT b.owner_name,
 CASE WHEN b.owner_phone_visibility='public' OR b.owner_id=$2::uuid OR EXISTS (
 SELECT 1 FROM lokama.partnerships k JOIN lokama.businesses viewer
 ON viewer.owner_id=$2::uuid
 WHERE k.status='active' AND
 ((k.producer_id=b.id AND k.retailer_id=viewer.id) OR
 (k.retailer_id=b.id AND k.producer_id=viewer.id)))
 THEN b.owner_phone ELSE '' END
 FROM lokama.businesses b JOIN lokama.profiles p ON p.user_id=b.owner_id
 WHERE b.slug=$1 AND b.visibility='public' AND p.status='active'`, slug, session.ID).
		Scan(&result.OwnerName, &result.OwnerPhone)
	if errors.Is(err, pgx.ErrNoRows) {
		return fail(c, 404, "NOT_FOUND", "Profil usaha tidak ditemukan.")
	}
	if err != nil {
		return err
	}
	c.Set("Cache-Control", "private, no-store")
	return respond(c, 200, result, "")
}
