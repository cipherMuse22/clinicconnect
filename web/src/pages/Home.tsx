import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Icon, IconName, LogoMark, Pulse } from "../icons";
import { Num } from "../ui";
import "./home.css";

/* ---------- small interaction helpers ---------- */

/** 3D tilt + moving light that follow the pointer. Pure CSS variables, no re-renders. */
function useTilt<T extends HTMLElement>(max = 9) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--rx", `${((0.5 - y) * max).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((x - 0.5) * max).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    };
    const leave = () => {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [max]);
  return ref;
}

function Tilt({ className = "", max, children }: { className?: string; max?: number; children: ReactNode }) {
  const ref = useTilt<HTMLDivElement>(max);
  return (
    <div ref={ref} className={`tilt ${className}`}>
      <div className="tilt-in">{children}</div>
    </div>
  );
}

/** Fade/slide in when scrolled into view. */
function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return setSeen(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${seen ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function CountOnView({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return setOn(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setOn(true), io.disconnect()), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <span ref={ref}>
      <Num value={on ? to : 0} />
      {suffix}
    </span>
  );
}

/* ---------- content (illustrative: ClinicConnect is a fictional clinic group) ---------- */

const SERVICES: { icon: IconName; title: string; text: string; img: string; tag: string }[] = [
  { icon: "user", title: "General consultation", text: "Same-week appointments with a GP who has your full history to hand.", img: "exam", tag: "From R550" },
  { icon: "shield", title: "Minor procedures", text: "Stitches, wound care and small day procedures in a calm, sterile suite.", img: "theatre", tag: "Same day" },
  { icon: "chart", title: "Imaging & results", text: "X-rays reviewed with you in the room, results sent straight to the app.", img: "xray", tag: "Results in app" },
  { icon: "bell", title: "Chronic care", text: "Repeat scripts, check-ins and reminders so ongoing care never lapses.", img: "equip", tag: "Reminders" },
];

const STEPS: { n: string; title: string; text: string }[] = [
  { n: "01", title: "Book", text: "Pick a branch, a service and a time on the app. Takes under a minute." },
  { n: "02", title: "Check in", text: "Scan the QR code at the door. No forms, no queue at the desk." },
  { n: "03", title: "Wait less", text: "Watch your place in line live and wait where you like, not in a chair." },
  { n: "04", title: "Get care", text: "Your name is called, your notes are ready, your visit starts on time." },
];

const TEAM = [
  { name: "Dr Naledi Mokoena", role: "Lead physician", note: "Family medicine · 14 yrs", hue: 172 },
  { name: "Dr Samir Patel", role: "Imaging & diagnostics", note: "Radiology · 11 yrs", hue: 205 },
  { name: "Sr Thandi Dlamini", role: "Head of nursing", note: "Chronic care · 17 yrs", hue: 12 },
  { name: "Lerato Khumalo", role: "Patient experience", note: "Front of house · 8 yrs", hue: 38 },
];

const QUOTES = [
  { q: "I used to lose half a morning in a waiting room. Now I get a message when I should walk in. That's the whole review.", n: "Karabo M.", w: "Sandton branch" },
  { q: "My mom's repeat scripts are never missed any more. The reminders alone are worth it.", n: "Priya N.", w: "Rosebank branch" },
  { q: "Checked in with my phone, sat in the car, was called in 6 minutes later. Wild.", n: "Sipho D.", w: "Midrand branch" },
];

const BRANCHES = [
  { name: "Sandton", addr: "12 Rivonia Rd, Sandton", hours: "Mon–Fri 07:00–19:00 · Sat 08:00–13:00" },
  { name: "Rosebank", addr: "7 Cradock Ave, Rosebank", hours: "Mon–Fri 07:30–18:00 · Sat 08:00–12:00" },
  { name: "Midrand", addr: "3 Old Pretoria Rd, Midrand", hours: "Mon–Fri 07:30–18:00" },
];

const initials = (n: string) => n.replace(/^(Dr|Sr)\s/, "").split(" ").map((p) => p[0]).slice(0, 2).join("");

/* ---------- page ---------- */

export default function Home() {
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [quote, setQuote] = useState(0);
  const [sent, setSent] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = "ClinicConnect — Less waiting. Better care.";
    // The public site is designed in light colours, whatever theme staff chose in the dashboard.
    const root = document.documentElement;
    const prevTheme = root.dataset.theme;
    root.dataset.theme = "light";
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      const bg = heroRef.current?.querySelector<HTMLElement>(".hero-bg");
      if (bg && window.scrollY < 900) bg.style.transform = `translate3d(0, ${window.scrollY * 0.25}px, 0) scale(1.08)`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (prevTheme) root.dataset.theme = prevTheme;
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setQuote((q) => (q + 1) % QUOTES.length), 6500);
    return () => clearInterval(t);
  }, []);

  const heroTilt = useTilt<HTMLDivElement>(7);
  const go = () => setMenu(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setSent(true); // demo only: nothing is sent anywhere
  }

  return (
    <div className="home">
      <a className="skip" href="#main">Skip to content</a>

      <header className={`hnav ${scrolled ? "solid" : ""}`}>
        <a className="hbrand" href="#top" onClick={go}>
          <LogoMark size={32} />
          <span>Clinic<b>Connect</b></span>
        </a>
        <nav className={menu ? "open" : ""} aria-label="Main">
          <a href="#about" onClick={go}>About</a>
          <a href="#services" onClick={go}>Services</a>
          <a href="#how" onClick={go}>How it works</a>
          <a href="#team" onClick={go}>Our team</a>
          <a href="#contact" onClick={go}>Contact</a>
          <Link className="hbtn ghost mobile-only" to="/login">Sign in</Link>
        </nav>
        <Link className="hbtn ghost desk-only" to="/register">Create account</Link>
        <Link className="hbtn ghost desk-only" to="/login"><Icon name="lock" size={15} /> Sign in</Link>
        <button className="hburger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <Icon name={menu ? "x" : "menu"} size={22} />
        </button>
      </header>

      <main id="main">
        {/* HERO */}
        <section className="hero" id="top" ref={heroRef}>
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="live-dot" /> Now open · 3 branches</p>
              <h1>Less waiting.<br />Better <em>care.</em></h1>
              <p className="hero-lead">Appointments, check-in, queues and stock for every branch, in one place. Book on your phone, walk in when it's your turn.</p>
              <div className="hero-cta">
                <a className="hbtn primary" href="#how">See how it works</a>
                <a className="hbtn soft" href="#contact">Find a branch</a>
              </div>
              <ul className="hero-proof">
                <li><b><CountOnView to={6} suffix=" min" /></b><span>average wait</span></li>
                <li><b><CountOnView to={98} suffix="%" /></b><span>would recommend</span></li>
                <li><b><CountOnView to={3} /></b><span>branches</span></li>
              </ul>
            </div>

            <div className="hero-stage" ref={heroTilt}>
              <div className="hero-photo"><img src="/img/doctor.jpg" alt="A doctor explaining an X-ray to a patient" /></div>
              <div className="live-card g-a">
                <div className="lc-top"><span className="live-dot" /> Now serving · Sandton</div>
                <div className="lc-num">A-042</div>
                <div className="lc-foot"><span>Next: A-043, A-044</span><span>3 waiting</span></div>
              </div>
              <div className="live-card g-b">
                <span className="lc-ic"><Icon name="check" size={18} /></span>
                <div><strong>Checked in</strong><span>Dr Mokoena · 10:20</span></div>
              </div>
              <div className="live-card g-c">
                <span className="lc-ic peach"><Icon name="bell" size={18} /></span>
                <div><strong>You're next</strong><span>Walk in now</span></div>
              </div>
            </div>
          </div>
        </section>

        {/* ABOUT */}
        <section className="sec about-sec" id="about">
          <div className="wrap about">
            <Reveal className="about-media">
              <Tilt className="photo" max={5}>
                <img src="/img/exam.jpg" alt="A bright, calm consulting room" loading="lazy" />
                <div className="photo-badge"><Icon name="shield" size={16} /> Clean, calm, private rooms</div>
              </Tilt>
            </Reveal>
            <Reveal delay={120} className="about-copy">
              <p className="eyebrow">About us</p>
              <h2>A clinic that respects your time.</h2>
              <p>ClinicConnect is a small group of private clinics built around one idea: most of what makes healthcare stressful is waiting and not knowing. So we fixed the waiting and the not knowing.</p>
              <ul className="ticks">
                <li><Icon name="check" size={16} /> Live queue you can watch from the car or the coffee shop</li>
                <li><Icon name="check" size={16} /> One record across all branches, so you never repeat yourself</li>
                <li><Icon name="check" size={16} /> Reminders for visits and repeat scripts, in your language</li>
              </ul>
            </Reveal>
          </div>
        </section>

        {/* SERVICES */}
        <section className="sec alt" id="services">
          <div className="wrap">
            <Reveal><p className="eyebrow">What we offer</p><h2 className="center-h">Care for the everyday, close to home.</h2></Reveal>
            <div className="svc-grid">
              {SERVICES.map((s, i) => (
                <Reveal key={s.title} delay={i * 90}>
                  <Tilt className="svc" max={10}>
                    <div className="svc-bg" style={{ backgroundImage: `url(/img/${s.img}.jpg)` }} />
                    <div className="svc-glass">
                      <span className="svc-ic"><Icon name={s.icon} size={20} /></span>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                      <span className="svc-tag">{s.tag}</span>
                    </div>
                  </Tilt>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* HOW */}
        <section className="sec dark" id="how">
          <div className="wrap">
            <Reveal><p className="eyebrow-light">Your visit, redesigned</p><h2 className="center-h light">Four steps. Almost no waiting.</h2></Reveal>
            <div className="steps">
              <Pulse live className="steps-line" />
              {STEPS.map((s, i) => (
                <Reveal key={s.n} delay={i * 120}>
                  <div className="step">
                    <span className="step-n">{s.n}</span>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* TEAM */}
        <section className="sec" id="team">
          <div className="wrap">
            <Reveal><p className="eyebrow">Our team</p><h2 className="center-h">People who remember your name.</h2></Reveal>
            <div className="team-grid">
              {TEAM.map((t, i) => (
                <Reveal key={t.name} delay={i * 90}>
                  <Tilt className="member" max={12}>
                    <div className="m-avatar" style={{ ["--h" as string]: t.hue }}>{initials(t.name)}</div>
                    <h3>{t.name}</h3>
                    <p className="m-role">{t.role}</p>
                    <p className="m-note">{t.note}</p>
                  </Tilt>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* TESTIMONIALS */}
        <section className="sec quote-sec">
          <div className="quote-bg" style={{ backgroundImage: "url(/img/exam.jpg)" }} />
          <div className="wrap">
            <Reveal>
              <div className="quote-glass" aria-live="polite">
                <p className="eyebrow-light">Better, in their words</p>
                <blockquote key={quote}>“{QUOTES[quote].q}”</blockquote>
                <p className="who"><b>{QUOTES[quote].n}</b> · {QUOTES[quote].w}</p>
                <div className="dots" role="tablist" aria-label="Testimonials">
                  {QUOTES.map((_, i) => (
                    <button key={i} role="tab" aria-selected={i === quote} aria-label={`Testimonial ${i + 1}`} className={i === quote ? "on" : ""} onClick={() => setQuote(i)} />
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* CONTACT */}
        <section className="sec" id="contact">
          <div className="wrap contact">
            <Reveal>
              <img className="caduceus-badge" src="/img/caduceus.png" alt="" aria-hidden="true" />
              <p className="eyebrow">Contact</p>
              <h2>Come in, call, or write.</h2>
              <div className="branch-list">
                {BRANCHES.map((b) => (
                  <Tilt key={b.name} className="branch" max={6}>
                    <span className="b-ic"><Icon name="branch" size={18} /></span>
                    <div><strong>{b.name}</strong><span>{b.addr}</span><small>{b.hours}</small></div>
                  </Tilt>
                ))}
              </div>
              <p className="muted small">Call 011 555 0100 · hello@clinicconnect.example · After-hours emergencies: go to your nearest emergency room.</p>
            </Reveal>
            <Reveal delay={120}>
              <form className="cform" onSubmit={submit}>
                {sent ? (
                  <div className="sent"><Icon name="check" size={22} /><h3>Thanks, we'll be in touch.</h3><p>This is a demo form, so nothing was actually sent.</p></div>
                ) : (
                  <>
                    <h3>Send us a message</h3>
                    <label>Your name<input required autoComplete="off" placeholder="Karabo Mokoena" /></label>
                    <label>Email<input required type="email" autoComplete="off" placeholder="you@example.com" /></label>
                    <label>How can we help?<textarea required rows={4} placeholder="I'd like to book a check-up at Sandton…" /></label>
                    <button className="hbtn primary" type="submit">Send message</button>
                  </>
                )}
              </form>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="hfoot">
        <div className="wrap hfoot-in">
          <span className="hbrand"><LogoMark size={26} /><span>Clinic<b>Connect</b></span></span>
          <img className="caduceus-foot" src="/img/caduceus.png" alt="" aria-hidden="true" />
        </div>
        <p className="fine">ClinicConnect is a fictional clinic group built as a portfolio project. Names, reviews and addresses are illustrative.</p>
        <p className="fine copy">© {new Date().getFullYear()} ClinicConnect. All rights reserved. Designed and built by Mercy Mothata.</p>
      </footer>
    </div>
  );
}
