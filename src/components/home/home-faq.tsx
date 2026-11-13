import { getTranslations } from "next-intl/server";

export async function HomeFaq() {
  const t = await getTranslations("faq");
  const items = t.raw("items") as Array<{ question: string; answer: string }>;

  return (
    <div className="divide-y divide-line rounded-[2rem] bg-card shadow-sm">
      {items.map((item) => (
        <details key={item.question} className="group px-5 sm:px-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-display text-xl text-fuchsia marker:content-none [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <span
              aria-hidden
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach text-lg font-sans text-fuchsia transition group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="pb-5 text-sm leading-6 text-muted">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
