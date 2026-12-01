import { FormEvent, useEffect, useMemo, useState } from "react";

const A = "/assets";

type Category = "Technology" | "Agriculture" | "Engineering" | "Science" | "Education" | "Business";
type Program = {
  name: string;
  category: Category;
  degree: "Bachelor of Science" | "Bachelor of Arts";
  description: string;
  icon: string;
};

const categories: { name: Category; description: string; icon: string }[] = [
  {
    name: "Technology",
    description: "Explore computing, digital systems, and technology-led problem solving.",
    icon: `${A}/948b2.svg`,
  },
  {
    name: "Agriculture",
    description: "Discover food systems, natural resources, and environmental development.",
    icon: `${A}/96ac9.svg`,
  },
  {
    name: "Engineering",
    description: "Explore infrastructure, design, innovation, and applied problem solving.",
    icon: `${A}/91ff5.svg`,
  },
  {
    name: "Science",
    description: "Discover scientific inquiry, mathematics, and the natural sciences.",
    icon: `${A}/995ac.svg`,
  },
  {
    name: "Education",
    description: "Explore teaching, learning, and the development of future communities.",
    icon: `${A}/7feae.svg`,
  },
  {
    name: "Business",
    description: "Explore enterprise, organizations, leadership, and economic decision-making.",
    icon: `${A}/ec234.svg`,
  },
];

const programs: Program[] = [
  {
    name: "Bachelor of Science in Nursing",
    category: "Science",
    degree: "Bachelor of Science",
    description: "Explore compassionate care, health, and the foundations of clinical practice.",
    icon: `${A}/ec234.svg`,
  },
  {
    name: "Bachelor of Science in Agriculture",
    category: "Agriculture",
    degree: "Bachelor of Science",
    description:
      "Explore food systems, sustainable production, and responsible resource management.",
    icon: `${A}/96ac9.svg`,
  },
  {
    name: "Bachelor of Science in Civil Engineering",
    category: "Engineering",
    degree: "Bachelor of Science",
    description: "Explore the design of resilient structures, infrastructure, and communities.",
    icon: `${A}/91ff5.svg`,
  },
  {
    name: "Bachelor of Science in Biology",
    category: "Science",
    degree: "Bachelor of Science",
    description: "Understand living systems through scientific inquiry and discovery.",
    icon: `${A}/995ac.svg`,
  },
  {
    name: "Bachelor of Science in Mathematics",
    category: "Science",
    degree: "Bachelor of Science",
    description: "Develop analytical thinking through mathematical ideas and problem-solving.",
    icon: `${A}/948b2.svg`,
  },
  {
    name: "Bachelor of Arts in Political Science",
    category: "Education",
    degree: "Bachelor of Arts",
    description: "Examine governance, public policy, and the institutions that shape society.",
    icon: `${A}/7feae.svg`,
  },
];

const navItems = [
  ["Programs", "programs"],
  ["Academic Paths", "paths"],
  ["SASE Resources", "recommendations"],
  ["About", "about"],
  ["Contact", "contact"],
] as const;

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <button
      className={`brand ${light ? "brand--light" : ""}`}
      onClick={() => scrollTo("top")}
      aria-label="UniPath home"
    >
      <img src={`${A}/948b2.svg`} alt="" />
      <span>
        <strong>UniPath</strong>
        <small>YOUR FUTURE · YOUR PATH</small>
      </span>
    </button>
  );
}

function SectionHeading({
  eyebrow,
  title,
  copy,
}: {
  eyebrow: string;
  title: string;
  copy?: string;
}) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {copy && <p className="section-copy">{copy}</p>}
    </div>
  );
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const [category, setCategory] = useState<"All" | Category>("All");
  const [degree, setDegree] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<Program[] | null>(null);

  const visiblePrograms = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return programs.filter(
      (program) =>
        (category === "All" || program.category === category) &&
        (degree === "All" || program.degree === degree) &&
        (!normalized ||
          program.name.toLowerCase().includes(normalized) ||
          program.category.toLowerCase().includes(normalized)),
    );
  }, [category, degree, query]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -60%", threshold: [0.05, 0.25, 0.6] },
    );
    ["top", "paths", "programs", "recommendations", "about", "contact"].forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSelectedProgram(null);
        setGuideOpen(false);
      }
    };
    document.addEventListener("keydown", close);
    document.body.classList.toggle("no-scroll", Boolean(selectedProgram || guideOpen || menuOpen));
    return () => {
      document.removeEventListener("keydown", close);
      document.body.classList.remove("no-scroll");
    };
  }, [selectedProgram, guideOpen, menuOpen]);

  const chooseCategory = (next: "All" | Category) => {
    setCategory(next);
    scrollTo("programs");
  };

  const clearFilters = () => {
    setCategory("All");
    setDegree("All");
    setQuery("");
  };

  const submitRecommendation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const score = Number(data.get("score"));
    const preference = data.get("preference") as "All" | Category;
    if (!data.get("score") || !Number.isFinite(score) || score < 0) {
      setFormError("Enter a valid non-negative number exactly as it appears on your SASE result.");
      setRecommendations(null);
      return;
    }
    setFormError("");
    setIsLoading(true);
    setRecommendations(null);
    window.setTimeout(() => {
      const matches =
        preference === "All"
          ? programs.slice(0, 3)
          : programs.filter((item) => item.category === preference).slice(0, 3);
      setRecommendations(matches.length ? matches : programs.slice(0, 3));
      setIsLoading(false);
    }, 650);
  };

  return (
    <div id="top">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navItems.map(([label, id]) => (
              <button
                key={id}
                className={activeSection === id ? "active" : ""}
                onClick={() => scrollTo(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            className="button button--primary header-cta"
            onClick={() => scrollTo("programs")}
          >
            Find My Program
          </button>
          <button
            className="menu-button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
        </div>
        <div className={`mobile-nav ${menuOpen ? "mobile-nav--open" : ""}`} aria-hidden={!menuOpen}>
          {navItems.map(([label, id]) => (
            <button
              key={id}
              onClick={() => {
                setMenuOpen(false);
                scrollTo(id);
              }}
            >
              {label}
              <span>↘</span>
            </button>
          ))}
          <button
            className="button button--primary"
            onClick={() => {
              setMenuOpen(false);
              scrollTo("programs");
            }}
          >
            Find My Program
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy reveal">
              <p className="hero-eyebrow">
                <span /> EXPLORE YOUR FUTURE
              </p>
              <h1>
                Discover Where Your <em>Future</em> Begins.
              </h1>
              <div className="gold-rule" />
              <p className="hero-description">
                Explore academic programs and find the path that matches your passion, interests,
                and aspirations.
              </p>
              <div className="hero-actions">
                <button className="button button--bright" onClick={() => scrollTo("programs")}>
                  Explore Programs
                </button>
                <button className="button button--soft" onClick={() => scrollTo("paths")}>
                  Find Your Academic Path
                </button>
              </div>
              <p className="hero-note">A clearer way to explore what comes next.</p>
            </div>
            <figure className="campus reveal reveal--delay">
              <div className="campus-index">01</div>
              <img src={`${A}/e544c.png`} alt="Aerial landscape view of MSU Main Campus" />
              <figcaption>
                <img src={`${A}/b598c.svg`} alt="" />
                <span>MSU Main Campus · Marawi City</span>
                <small>Campus view</small>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="journey-strip" aria-label="How UniPath works">
          <div className="container journey-grid">
            {[
              ["01", "Choose a field", "Start with what inspires you."],
              ["02", "Explore programs", "Compare your possibilities."],
              ["03", "Find your path", "Move forward with confidence."],
            ].map(([number, title, copy]) => (
              <div className="journey-item" key={number}>
                <span>{number}</span>
                <p>
                  <strong>{title}</strong>
                  <small>{copy}</small>
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="paths" className="section paths-section">
          <div className="container">
            <SectionHeading
              eyebrow="01 / EXPLORE YOUR POSSIBILITIES"
              title="Find Your Academic Path"
              copy="Choose an area that interests you. Your selection will instantly shape the program results below."
            />
            <div className="category-toolbar">
              <button
                className={category === "All" ? "active" : ""}
                onClick={() => chooseCategory("All")}
              >
                All Programs
              </button>
              <span>Start broad, then narrow your direction.</span>
            </div>
            <div className="category-grid">
              {categories.map((item, index) => (
                <button
                  className={`category-card ${category === item.name ? "category-card--active" : ""}`}
                  key={item.name}
                  onClick={() => chooseCategory(item.name)}
                  aria-pressed={category === item.name}
                >
                  <span className="category-number">0{index + 1}</span>
                  <img src={item.icon} alt="" />
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  <strong>
                    Explore category <span>→</span>
                  </strong>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="programs" className="section programs-section">
          <div className="container">
            <SectionHeading
              eyebrow="02 / YOUR NEXT CHAPTER"
              title="Explore Available Programs"
              copy="Search and filter the sample catalog to discover a direction that feels right for you."
            />
            <div className="data-notice">
              <strong>Sample catalog · verification in progress</strong>
              <span>
                Program names and descriptions are illustrative and must be verified with the
                university before use.
              </span>
            </div>
            <div className="filters">
              <label className="search-control">
                <span className="sr-only">Search programs</span>
                <img src={`${A}/d3246.svg`} alt="" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search programs by name"
                />
              </label>
              <label>
                <span className="sr-only">Academic category</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as "All" | Category)}
                >
                  <option value="All">All categories</option>
                  {categories.map((item) => (
                    <option key={item.name}>{item.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Degree type</span>
                <select value={degree} onChange={(event) => setDegree(event.target.value)}>
                  <option value="All">All degree types</option>
                  <option>Bachelor of Science</option>
                  <option>Bachelor of Arts</option>
                </select>
              </label>
            </div>
            <div className="results-toolbar" aria-live="polite">
              <p>
                <strong>{visiblePrograms.length}</strong>{" "}
                {visiblePrograms.length === 1 ? "program" : "programs"} found
              </p>
              {(category !== "All" || degree !== "All" || query) && (
                <button onClick={clearFilters}>Clear all filters</button>
              )}
            </div>
            {visiblePrograms.length ? (
              <div className="program-grid">
                {visiblePrograms.map((program) => (
                  <button
                    className="program-card"
                    key={program.name}
                    onClick={() => setSelectedProgram(program)}
                  >
                    <div className="program-card-top">
                      <img src={program.icon} alt="" />
                      <span>Sample data</span>
                    </div>
                    <p className="program-category">{program.category}</p>
                    <h3>{program.name}</h3>
                    <p>{program.description}</p>
                    <small>{program.degree} · Details to be confirmed</small>
                    <strong>
                      View Program Details <img src={`${A}/8f23f.svg`} alt="" />
                    </strong>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <img src={`${A}/d3246.svg`} alt="" />
                <h3>No programs match those filters</h3>
                <p>Try a different search term or return to the full sample catalog.</p>
                <button className="button button--primary" onClick={clearFilters}>
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        </section>

        <section id="recommendations" className="section recommendation-section">
          <div className="container recommendation-grid">
            <div>
              <SectionHeading
                eyebrow="03 / A LITTLE GUIDANCE, A BIG NEXT STEP"
                title="Find Programs That Match Your Potential"
                copy="Use your interests and SASE result to explore illustrative program recommendations."
              />
              <div className="benefits">
                <p>
                  <span>01</span>
                  <strong>Start with your interests</strong>
                  <small>Choose the academic direction that feels most relevant.</small>
                </p>
                <p>
                  <span>02</span>
                  <strong>Get a focused shortlist</strong>
                  <small>See sample programs from the available catalog.</small>
                </p>
                <p>
                  <span>03</span>
                  <strong>Confirm before deciding</strong>
                  <small>Always verify criteria with official university sources.</small>
                </p>
              </div>
            </div>
            <form className="recommendation-form" onSubmit={submitRecommendation} noValidate>
              <div className="form-title">
                <span>STUDENT GUIDANCE TOOL</span>
                <h3>Start with your SASE result</h3>
              </div>
              <label>
                Student name <small>Optional</small>
                <input name="name" type="text" placeholder="How should we address you?" />
              </label>
              <label>
                SASE score
                <input
                  name="score"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="Enter the score shown on your result"
                  aria-describedby="score-help score-error"
                />
                <small id="score-help">This demo does not apply official score thresholds.</small>
              </label>
              <label>
                Preferred academic category
                <select name="preference" defaultValue="All">
                  <option value="All">No preference yet</option>
                  {categories.map((item) => (
                    <option key={item.name}>{item.name}</option>
                  ))}
                </select>
              </label>
              {formError && (
                <p className="form-error" id="score-error" role="alert">
                  {formError}
                </p>
              )}
              <button className="button button--primary form-submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <span className="spinner" /> Generating your shortlist…
                  </>
                ) : (
                  "Find Matching Programs"
                )}
              </button>
              {recommendations && (
                <div className="recommendation-results" aria-live="polite">
                  <strong>Illustrative matches</strong>
                  <p>Based on your preferred category, not admission criteria.</p>
                  {recommendations.map((program) => (
                    <button
                      type="button"
                      key={program.name}
                      onClick={() => setSelectedProgram(program)}
                    >
                      {program.name}
                      <span>→</span>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="text-button" onClick={() => setGuideOpen(true)}>
                How recommendations work
              </button>
              <p className="disclaimer">
                Recommendations are informational only and do not indicate or guarantee admission
                eligibility.
              </p>
            </form>
          </div>
        </section>

        <section id="about" className="section about-section">
          <div className="container about-grid">
            <SectionHeading
              eyebrow="04 / ABOUT UNIPATH"
              title="A clearer path to your next chapter."
              copy="UniPath brings academic directions and sample program information into one welcoming space, so students can explore with curiosity and move forward with confidence."
            />
            <div className="editorial-steps">
              {[
                [
                  "01",
                  "Explore your options.",
                  "Browse distinct academic paths without the overwhelm.",
                ],
                [
                  "02",
                  "Discover your strengths.",
                  "Use your interests to create a more focused point of view.",
                ],
                [
                  "03",
                  "Choose your next step.",
                  "Confirm program details and requirements with official sources.",
                ],
              ].map(([number, title, copy]) => (
                <div key={number}>
                  <span>{number}</span>
                  <p>
                    <strong>{title}</strong>
                    <small>{copy}</small>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact">
        <div className="container">
          <div className="footer-rule" />
          <div className="footer-grid">
            <div className="footer-brand">
              <Brand light />
              <p>
                A student-centered space for exploring academic possibilities and planning a more
                informed next step.
              </p>
              <small>Academic project concept · Not an official admissions portal.</small>
            </div>
            <div>
              <h3>Explore UniPath</h3>
              <button onClick={() => scrollTo("programs")}>Programs</button>
              <button onClick={() => scrollTo("paths")}>Academic Paths</button>
              <button onClick={() => scrollTo("recommendations")}>SASE Resources</button>
            </div>
            <div>
              <h3>Academic resources</h3>
              <button onClick={() => setGuideOpen(true)}>How recommendations work</button>
              <a
                href="https://www.msumain.edu.ph/university-overview/"
                target="_blank"
                rel="noreferrer"
              >
                Official campus overview ↗
              </a>
            </div>
            <div>
              <h3>Contact</h3>
              <p>Contact details are available through official university channels.</p>
              <p>Marawi City, Philippines</p>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} UniPath. Educational project concept.</span>
            <span>Program information remains subject to verification.</span>
          </div>
        </div>
      </footer>

      {selectedProgram && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setSelectedProgram(null)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="program-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedProgram(null)}
              aria-label="Close program details"
            >
              ×
            </button>
            <img className="modal-icon" src={selectedProgram.icon} alt="" />
            <p className="eyebrow">{selectedProgram.category} · SAMPLE PROGRAM</p>
            <h2 id="program-title">{selectedProgram.name}</h2>
            <p>{selectedProgram.description}</p>
            <div className="modal-detail">
              <span>Degree type</span>
              <strong>{selectedProgram.degree}</strong>
            </div>
            <div className="data-notice">
              <strong>Details pending verification</strong>
              <span>
                Official curriculum, college affiliation, admission criteria, and availability are
                not included in this sample.
              </span>
            </div>
            <button
              className="button button--primary"
              onClick={() => {
                setSelectedProgram(null);
                scrollTo("recommendations");
              }}
            >
              Use in guidance tool
            </button>
          </div>
        </div>
      )}

      {guideOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setGuideOpen(false)}>
          <div
            className="modal modal--guide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setGuideOpen(false)}
              aria-label="Close guidance information"
            >
              ×
            </button>
            <p className="eyebrow">HOW IT WORKS</p>
            <h2 id="guide-title">Recommendations offer direction—not a decision.</h2>
            <p>
              UniPath uses your preferred academic category to create a shortlist from the sample
              catalog. Your score is accepted as part of the experience, but it is not compared with
              admission cutoffs because verified criteria are unavailable.
            </p>
            <p className="guide-note">
              Always confirm program availability, requirements, and eligibility with official
              university sources.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
