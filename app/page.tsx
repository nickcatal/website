import Image from "next/image";
import { BioRewriter } from "@/components/BioRewriter";
import { BIOGRAPHY, LINKS, PROFILE } from "@/lib/bio";

export default function Home() {
  return (
    <main className="mx-auto max-w-[800px] px-5 py-10">
      <Image
        src={PROFILE.image.src}
        alt={PROFILE.image.alt}
        width={PROFILE.image.width}
        height={PROFILE.image.height}
        priority
        sizes="(max-width: 600px) 100vw, 600px"
        className="mx-auto mb-10 block h-auto w-full max-w-[600px] rounded-lg"
      />

      <h1 className="font-display mb-5 text-[2.8em] font-bold text-[var(--heading)] max-[600px]:text-[2.2em]">
        {PROFILE.name}
      </h1>

      <section
        aria-label="Biography"
        className="text-[1.1em] leading-[1.8] text-[#444] max-[600px]:text-[1em]"
      >
        {BIOGRAPHY.map((paragraph, i) => (
          <p key={i} className="mb-[1.2em] last:mb-0">
            {paragraph}
          </p>
        ))}
      </section>

      <BioRewriter />

      <section className="mt-10" aria-label="Connect">
        <h2 className="font-display mb-[15px] text-[1.7em] font-bold text-[var(--heading)]">
          Connect
        </h2>
        <ul className="m-0 list-none p-0">
          {LINKS.map((link) => (
            <li
              key={link.href}
              className="mr-5 mb-[10px] inline-block max-[600px]:mr-0 max-[600px]:block"
            >
              <a
                href={link.href}
                {...(link.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="text-[1.1em] text-[var(--link)] no-underline transition-colors duration-200 hover:text-[var(--link-hover)] hover:underline focus-visible:rounded-sm focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
