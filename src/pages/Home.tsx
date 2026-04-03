import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Instagram, ArrowRight, ExternalLink } from "lucide-react";

const FORMS = [
  {
    label: "Collaboration & Sponsorship",
    url: "https://forms.gle/7WRDDa6XfUcnH8cg9",
    desc: "Collaborate, sponsor, or partner with TSS",
    tag: "OPEN",
  },
  {
    label: "Core Team Application",
    url: "https://forms.gle/Dp5VFEbwzDiAJm9F9",
    desc: "Be at the heart of TSS",
    tag: "OPEN",
  },
  {
    label: "Secretariat Application 2.0",
    url: "https://forms.gle/VV7dgeszyHmZayNp6",
    desc: "Be the force that keeps the summit moving",
    tag: "OPEN",
  },
  {
    label: "Intern Application",
    url: "https://forms.gle/LmaBU4jy92iwcjez6",
    desc: "Get hands-on conference experience",
    tag: "OPEN",
  },
];

const MARQUEE_TEXT = [
  "THE SAMAAGM SUMMIT",
  "YOUTH · MUN · INNOVATION",
  "THE ROOM DECIDES",
  "PLATFORM 9¾",
  "12 APRIL 2026",
  "INDIA'S FIRST DEMOCRATIC SUMMIT",
];

function useMousePos() {
  const pos = useRef({ x: -200, y: -200 });
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf: number;
    const move = (e: MouseEvent) => {
      pos.current = { x: e.clientX, y: e.clientY };
    };
    const tick = () => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate(${pos.current.x - 4}px, ${pos.current.y - 4}px)`;
      }
      if (ringRef.current) {
        const rx = parseFloat(
          ringRef.current.style.getPropertyValue("--rx") ||
            String(pos.current.x),
        );
        const ry = parseFloat(
          ringRef.current.style.getPropertyValue("--ry") ||
            String(pos.current.y),
        );
        const nx = rx + (pos.current.x - rx) * 0.12;
        const ny = ry + (pos.current.y - ry) * 0.12;
        ringRef.current.style.setProperty("--rx", String(nx));
        ringRef.current.style.setProperty("--ry", String(ny));
        ringRef.current.style.transform = `translate(${nx - 18}px, ${ny - 18}px)`;
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", move, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return { dotRef, ringRef };
}

function useReveal() {
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("h-visible");
            obs.unobserve(e.target);
          }
        }),
      { threshold: 0.07, rootMargin: "0px 0px -40px 0px" },
    );
    document.querySelectorAll(".h-reveal").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
}

function scrollTo(id: string) {
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function Home() {
  const [, navigate] = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { dotRef, ringRef } = useMousePos();
  useReveal();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function goRegister() {
    navigate("/register");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <div className="h-root">
      {/* Cursor */}
      <div className="h-cursor-dot" ref={dotRef} />
      <div className="h-cursor-ring" ref={ringRef} />

      {/* Global background FX */}
      <div className="h-bg-fx" aria-hidden>
        <div className="h-bg-noise" />
        <div className="h-bg-scan" />
        <div className="h-bg-glow h-bg-glow--top" />
        <div className="h-bg-glow h-bg-glow--mid" />
        <div className="h-bg-glow h-bg-glow--bot" />
        {[...Array(22)].map((_, i) => (
          <div
            key={i}
            className={`h-ptcl ${i % 5 === 0 ? "h-ptcl--gold" : ""}`}
            style={{
              left: `${(i * 4.5 + 3) % 100}%`,
              width: `${1.5 + (i % 3) * 1.5}px`,
              height: `${1.5 + (i % 3) * 1.5}px`,
              animationDuration: `${7 + (i % 9) * 2}s`,
              animationDelay: `${(i * 0.7) % 8}s`,
            }}
          />
        ))}
      </div>

      {/* NAV */}
      <header className={`h-nav${scrolled ? " h-nav--solid" : ""}`}>
        <div className="h-nav-inner">
          <button
            className="h-logo"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <span className="h-logo-tss">TSS</span>
            <span className="h-logo-sep" aria-hidden>
              —
            </span>
            <span className="h-logo-name">The Samaagm Summit</span>
          </button>

          <nav className="h-nav-links">
            {["about", "join", "vision", "founders"].map((id) => (
              <button
                key={id}
                className="h-nav-link"
                onClick={() => scrollTo(id)}
              >
                {id.charAt(0).toUpperCase() + id.slice(1)}
              </button>
            ))}
            <a
              className="h-nav-link h-nav-link--ig"
              href="https://www.instagram.com/thesamaagmsummit.tss"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Instagram size={13} />
              Instagram
            </a>
          </nav>

          <button className="h-reg-btn" onClick={goRegister}>
            Platform 9¾ — Event
            <ArrowRight size={14} />
          </button>

          <button
            className={`h-ham${menuOpen ? " h-ham--open" : ""}`}
            aria-label={menuOpen ? "Close" : "Menu"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>

        {menuOpen && (
          <div className="h-mobile-menu">
            {["about", "join", "vision", "founders"].map((id) => (
              <button
                key={id}
                className="h-mobile-link"
                onClick={() => {
                  scrollTo(id);
                  setMenuOpen(false);
                }}
              >
                {id.charAt(0).toUpperCase() + id.slice(1)}
              </button>
            ))}
            <a
              className="h-mobile-link"
              href="https://www.instagram.com/thesamaagmsummit.tss"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram ↗
            </a>
            <button
              className="h-reg-btn"
              style={{ marginTop: 16, width: "100%" }}
              onClick={() => {
                goRegister();
                setMenuOpen(false);
              }}
            >
              Platform 9¾ — Event
            </button>
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="h-hero">
        {/* Corner labels like Instagram posts */}
        <div className="h-corner h-corner--tl">
          <span>THE SAMAAGM SUMMIT</span>
        </div>
        <div className="h-corner h-corner--tr">
          <span>YOUTH · MUN · INNOVATION</span>
        </div>
        <div className="h-corner h-corner--bl">
          <span>YOUTH · MUN · INNOVATION</span>
        </div>
        <div className="h-corner h-corner--br">
          <span>INDIA'S FIRST DEMOCRATIC SUMMIT</span>
        </div>

        {/* Vertical side text */}
        <div className="h-side-text h-side-text--l" aria-hidden>
          <span>THE SAMAAGM SUMMIT — 2026 —</span>
        </div>
        <div className="h-side-text h-side-text--r" aria-hidden>
          <span>PLATFORM 9¾ — 12 APRIL — INDORE</span>
        </div>

        <div className="h-hero-inner">
          <p className="h-hero-kicker">
            <span className="h-kicker-line" />
            India's First Democratic Summit
            <span className="h-kicker-line" />
          </p>

          <h1 className="h-hero-title">
            <span className="h-hero-the">The</span>
            <span className="h-hero-main">
              {"Samaagm".split("").map((ch, i) => (
                <span
                  key={i}
                  className="h-hero-ch"
                  style={{ animationDelay: `${0.05 + i * 0.055}s` }}
                >
                  {ch}
                </span>
              ))}
            </span>
            <span className="h-hero-sub">Summit</span>
          </h1>

          <div className="h-hero-rule" aria-hidden />

          <p className="h-hero-desc">
            A youth-driven conference where students, thinkers,
            <br className="h-br" />
            and future leaders come together — to debate, to build, to lead.
          </p>

          <div className="h-hero-btns">
            <button className="h-cta h-cta--primary" onClick={goRegister}>
              Register for Platform 9¾
              <ArrowRight size={15} />
            </button>
            <button
              className="h-cta h-cta--secondary"
              onClick={() => scrollTo("join")}
            >
              Join Us
            </button>
            <a
              className="h-cta h-cta--secondary"
              href="https://www.instagram.com/thesamaagmsummit.tss"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Instagram size={16} color="white" />
            </a>
          </div>
        </div>

        <div className="h-scroll-cue" onClick={() => scrollTo("about")}>
          <span className="h-scroll-line" />
          <span className="h-scroll-label">Scroll</span>
        </div>
      </section>

      {/* MARQUEE STRIP */}
      <div className="h-marquee-strip" aria-hidden>
        <div className="h-marquee-track">
          {[...MARQUEE_TEXT, ...MARQUEE_TEXT, ...MARQUEE_TEXT].map((t, i) => (
            <span key={i} className="h-marquee-item">
              <span className="h-marquee-dot">✦</span>
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* ABOUT */}
      <section id="about" className="h-section">
        <div className="h-wrap">
          <div className="h-section-header h-reveal">
            <span className="h-eyebrow">About TSS</span>
            <h2 className="h-section-title">
              More than
              <br />a conference.
            </h2>
          </div>

          <div className="h-about-grid">
            <div className="h-about-body">
              <p className="h-p h-reveal">
                The Samaagm Summit is a youth-driven conference designed to
                bring together students, thinkers, and future leaders onto one
                platform. Built around meaningful dialogue, collaboration, and
                real-world problem solving.
              </p>
              <p className="h-p h-reveal">
                At its core, TSS hosts a{" "}
                <strong>Model United Nations (MUN)</strong> — where participants
                take on roles of global representatives and engage in structured
                debates on pressing international and social issues.
              </p>
              <p className="h-p h-reveal">
                The Samaagm Summit is not just another conference — it is an
                experience that combines intellectual discussion with
                engagement, participation, and innovation.
              </p>

              <div className="h-tags h-reveal">
                <span className="h-tag">📍 Dates — To Be Revealed</span>
                <span className="h-tag">🏛 Venue — To Be Revealed</span>
                <a
                  className="h-tag h-tag--link"
                  href="https://www.instagram.com/thesamaagmsummit.tss"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Instagram size={11} />
                  Stay Updated
                </a>
              </div>
            </div>

            <div className="h-about-cards">
              {[
                {
                  n: "01",
                  icon: "🎙",
                  head: "Model United Nations",
                  body: "Structured debates where you represent nations, propose resolutions, and engage with pressing global challenges.",
                },
                {
                  n: "02",
                  icon: "🗳",
                  head: "Democratic Format",
                  body: "Participants vote on pre-curated agenda options, helping shape the final committees and topics.",
                },
              ].map((s, i) => (
                <div
                  key={s.head}
                  className="h-about-card h-reveal"
                  style={{ transitionDelay: `${i * 0.1}s` }}
                >
                  <span className="h-card-num">{s.n}</span>
                  <div className="h-card-icon">{s.icon}</div>
                  <h4 className="h-card-head">{s.head}</h4>
                  <p className="h-card-body">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* DIVIDER */}
      <div className="h-hr">
        <span className="h-hr-text" aria-hidden>
          ✦ ✦ ✦
        </span>
      </div>

      {/* JOIN THE TEAM */}
      <section id="join" className="h-section h-section--accent">
        <div className="h-wrap">
          <div className="h-section-header h-reveal">
            <span className="h-eyebrow">Get Involved</span>
            <h2 className="h-section-title">
              Join
              <br />
              the team.
            </h2>
          </div>
          <p className="h-lead h-reveal">
            Whether you're here to lead, to organise, or to grow —<br />
            there's a seat for you at TSS. Applications are open now.
          </p>

          <div className="h-forms-grid">
            {FORMS.map((f, i) => (
              <a
                key={f.url}
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="h-form-card h-reveal"
                style={{ transitionDelay: `${i * 0.09}s` }}
              >
                <div className="h-form-card-top">
                  <span className="h-form-open">{f.tag}</span>
                  <ExternalLink size={13} className="h-form-ext" />
                </div>
                <h4 className="h-form-label">{f.label}</h4>
                <p className="h-form-desc">{f.desc}</p>
                <div className="h-form-arrow">
                  <ArrowRight size={14} />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* DIVIDER */}
      <div className="h-hr">
        <span className="h-hr-text" aria-hidden>
          ✦ ✦ ✦
        </span>
      </div>

      {/* DEMOCRATIC VISION */}
      <section id="vision" className="h-section">
        <div className="h-wrap">
          <div className="h-section-header h-reveal">
            <span className="h-eyebrow">The Concept</span>
            <h2 className="h-section-title">
              A summit shaped
              <br />
              by its delegates.
            </h2>
          </div>

          <div className="h-vision-grid">
            <div className="h-vision-body">
              <p className="h-p h-reveal">
                In many traditional MUNs, delegates often feel disconnected from
                the agendas being discussed. The Samaagm Summit is designed to
                change that.
              </p>

              <p className="h-p h-reveal">
                Before the conference, a series of{" "}
                <strong>interactive voting rounds on Instagram</strong> allows
                participants to choose between carefully curated agenda options.
                These votes help determine which topics and committees will
                ultimately be featured at the summit.
              </p>

              <p className="h-p h-reveal">
                This ensures that every agenda reflects the interests of the
                delegates, while still maintaining a structured, high-quality
                and well-moderated conference experience.
              </p>

              <blockquote className="h-quote h-reveal">
                <span className="h-quote-mark" aria-hidden>
                  "
                </span>
                A conference that is not just <em>for</em> the delegates — but{" "}
                <em>shaped with them</em>.
                <span className="h-quote-mark h-quote-mark--close" aria-hidden>
                  "
                </span>
              </blockquote>
            </div>

            <div className="h-pillars">
              {[
                {
                  n: "01",
                  head: "Voted Agendas",
                  body: "The community votes on Instagram to decide which topics get debated at each committee.",
                },
                {
                  n: "02",
                  head: "Curated Experiences",
                  body: "From music selection to event format — participants influence the environment they walk into.",
                },
              ].map((p, i) => (
                <div
                  key={p.n}
                  className="h-pillar h-reveal"
                  style={{ transitionDelay: `${i * 0.1}s` }}
                >
                  <span className="h-pillar-num">{p.n}</span>
                  <div>
                    <h4 className="h-pillar-head">{p.head}</h4>
                    <p className="h-pillar-body">{p.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* DIVIDER */}
      <div className="h-hr">
        <span className="h-hr-text" aria-hidden>
          ✦ ✦ ✦
        </span>
      </div>

      {/* FOUNDERS */}
      <section id="founders" className="h-section">
        <div className="h-wrap">
          <div className="h-section-header h-reveal">
            <span className="h-eyebrow">The Founders</span>
            <h2 className="h-section-title">
              Founded by students,
              <br />
              built for students.
            </h2>
          </div>

          <p className="h-lead h-reveal" style={{ maxWidth: 600 }}>
            TSS was founded with the vision of redefining youth conferences —
            making them more inclusive, engaging, and participant-driven.
          </p>

          <div className="h-founders-row">
            {[
              {
                initials: "SK",
                name: "Somya Khandare",
                role: "CEO & Founder",
                age: "15",
              },
              {
                initials: "AB",
                name: "Arjav Badjatya",
                role: "CMO & Founder",
                age: "16",
              },
            ].map((f, i) => (
              <div
                key={f.name}
                className="h-founder-card h-reveal"
                style={{ transitionDelay: `${i * 0.12}s` }}
              >
                <div className="h-founder-av">{f.initials}</div>
                <div className="h-founder-info">
                  <h3 className="h-founder-name">{f.name}</h3>
                  <p className="h-founder-role">{f.role} · TSS</p>
                  <span className="h-founder-age">{f.age} years old</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PLATFORM 9¾ EVENT BANNER */}
      <section className="h-event">
        <div className="h-event-bg" aria-hidden>
          <div className="h-event-glow" />
          <div className="h-event-grid" />
        </div>
        <div className="h-wrap h-event-inner">
          <div className="h-event-badge h-reveal">
            <span>Event by The Samaagm Summit</span>
          </div>

          <h2 className="h-event-title h-reveal">Platform 9¾</h2>
          <p className="h-event-tagline h-reveal">
            An immersive Harry Potter–themed social experience where magic meets
            music.
          </p>

          <div className="h-event-meta h-reveal">
            <div className="h-event-meta-item">
              <span className="h-event-meta-label">Date</span>
              <span className="h-event-meta-val">12 April 2026</span>
            </div>
            <div className="h-event-meta-sep" />
            <div className="h-event-meta-item">
              <span className="h-event-meta-label">Time</span>
              <span className="h-event-meta-val">4:00 PM – 8:00 PM</span>
            </div>
            <div className="h-event-meta-sep" />
            <div className="h-event-meta-item">
              <span className="h-event-meta-label">Venue</span>
              <span className="h-event-meta-val">Underdoggs, Indore</span>
            </div>
          </div>

          <p className="h-event-body h-reveal">
            Platform 9¾ is TSS's flagship social event — a Harry Potter-themed
            rave and challenge night.
          </p>

          <div className="h-event-note h-reveal">
            ✦ A separate, standalone event hosted by TSS — not part of the MUN
            conference.
          </div>

          <button className="h-cta h-cta--event h-reveal" onClick={goRegister}>
            Register for Platform 9¾
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="h-footer">
        <div className="h-footer-marquee" aria-hidden>
          <div className="h-marquee-track h-marquee-track--slow">
            {[...MARQUEE_TEXT, ...MARQUEE_TEXT, ...MARQUEE_TEXT].map((t, i) => (
              <span key={i} className="h-marquee-item">
                <span className="h-marquee-dot">✦</span>
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="h-wrap h-footer-inner">
          <div className="h-footer-brand">
            <span className="h-footer-tss">TSS</span>
            <span className="h-footer-name">The Samaagm Summit</span>
          </div>

          <div className="h-footer-links">
            <a
              href="https://www.instagram.com/thesamaagmsummit.tss"
              target="_blank"
              rel="noopener noreferrer"
              className="h-footer-link"
            >
              <Instagram size={13} />
              Instagram
            </a>
            <a
              href="mailto:thesamaagmsummit@gmail.com"
              className="h-footer-link"
            >
              thesamaagmsummit@gmail.com
            </a>
          </div>

          <p className="h-footer-copy">
            © 2026 The Samaagm Summit. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
