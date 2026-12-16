import { CatalogImage } from './Media';

export function BusinessPhoto({
  name,
  imageID,
  imageURL,
}: {
  name: string;
  imageID?: string | null;
  imageURL?: string | null;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return (
    <CatalogImage
      kind="profile"
      imageID={imageID}
      imageURL={imageURL}
      className="public-deal-photo"
      alt={`Foto usaha ${name}`}
      illustrationLabel
      fallback={
        <span className="public-deal-photo-empty">
          <strong aria-hidden="true">{initials || 'UM'}</strong>
          <small>Foto usaha belum tersedia</small>
        </span>
      }
    />
  );
}
