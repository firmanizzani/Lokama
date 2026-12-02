import { fallbackCategories, useCategories } from '../lib/categories';

export function CategorySelect({
  name,
  defaultValue = '',
  optional = true,
}: {
  name: string;
  defaultValue?: string;
  optional?: boolean;
}) {
  const { data } = useCategories();
  return (
    <label>
      Kategori
      <select
        name={name}
        defaultValue={defaultValue}
        required={!optional}
      >
        {optional && <option value="">Semua kategori</option>}
        {(data?.length ? data : fallbackCategories).map((category) => (
          <option
            key={category.code}
            value={category.code}
          >
            {category.label}
          </option>
        ))}
      </select>
    </label>
  );
}
