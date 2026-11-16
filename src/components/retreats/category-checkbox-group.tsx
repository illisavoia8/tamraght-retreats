export function CategoryCheckboxGroup({
  categories,
  selectedIds,
}: {
  categories: Array<{ id: string; name: string }>;
  selectedIds: string[];
}) {
  const selected = new Set(selectedIds);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-fuchsia">Retreat Categories — Select all that apply</legend>
      <p className="text-xs text-muted">One or more required. Surf & Yoga is its own category and is not added automatically.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {categories.map((category) => (
          <label
            key={category.id}
            className="flex items-center gap-2 rounded-2xl bg-card px-4 py-3 text-sm ring-1 ring-line"
          >
            <input
              type="checkbox"
              name="categoryIds"
              value={category.id}
              defaultChecked={selected.has(category.id)}
            />
            {category.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
