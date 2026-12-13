import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { useEffect, useState } from "react";
import {
  PROGRAMS_PAGE_SIZE,
  usePublicCatalogController,
} from "../../controllers/usePublicCatalogController";
import {
  CATEGORIES,
  SASE_SUBTEST_MAX,
  UNIPATH_ASSETS,
  formatScoreRequirementsSummary,
} from "../../models/catalogModel";
import type { Category, DegreeType } from "../../models/types";

const navItems = [
  ["Programs", "programs"],
  ["Academic Paths", "paths"],
  ["SASE Resources", "recommendations"],
  ["About", "about"],
  ["Contact", "contact"],
] as const;

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getPaginationItems(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) items.push("ellipsis");
  for (let page = left; page <= right; page += 1) {
    items.push(page);
  }
  if (right < totalPages - 1) items.push("ellipsis");
  items.push(totalPages);

  return items;
}

function Brand({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <button
      className={`brand ${light ? "brand--light" : ""}`}
      onClick={() => scrollToSection("top")}
      aria-label="MSUPath home"
    >
      <img src={UNIPATH_ASSETS.technology} alt="" />
      <span>
        <strong>MSUPath</strong>
        {!compact && <small>YOUR FUTURE · YOUR PATH</small>}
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

export function StudentExplorerView() {
  const {
    visiblePrograms,
    paginatedPrograms,
    currentPage,
    setCurrentPage,
    totalPages,
    pageRangeStart,
    pageRangeEnd,
    saseConfig,
    category,
    setCategory,
    degree,
    setDegree,
    query,
    setQuery,
    clearFilters,
    selectedProgram,
    setSelectedProgram,
    guideOpen,
    setGuideOpen,
    formError,
    isLoadingRecommendations,
    recommendations,
    submitRecommendation,
  } = usePublicCatalogController();

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const [showAllConditional, setShowAllConditional] = useState(false);
  const [aptitudeDraft, setAptitudeDraft] = useState("");
  const [englishDraft, setEnglishDraft] = useState("");
  const [mathDraft, setMathDraft] = useState("");
  const [scienceDraft, setScienceDraft] = useState("");

  const parseLiveSubtest = (raw: string, max: number): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const val = Number(trimmed);
    if (!Number.isFinite(val) || val < 0 || val > max) return null;
    return val;
  };

  const liveAptitude = parseLiveSubtest(aptitudeDraft, SASE_SUBTEST_MAX.aptitude);
  const liveEnglish = parseLiveSubtest(englishDraft, SASE_SUBTEST_MAX.english);
  const liveMath = parseLiveSubtest(mathDraft, SASE_SUBTEST_MAX.math);
  const liveScience = parseLiveSubtest(scienceDraft, SASE_SUBTEST_MAX.science);
  const hasAnyLiveScore =
    liveAptitude !== null ||
    liveEnglish !== null ||
    liveMath !== null ||
    liveScience !== null;
  const liveTotalSase = Number(
    ((liveAptitude ?? 0) + (liveEnglish ?? 0) + (liveMath ?? 0) + (liveScience ?? 0)).toFixed(2),
  );
  const livePercent = ((liveTotalSase / SASE_SUBTEST_MAX.total) * 100).toFixed(1);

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
  }, [selectedProgram, guideOpen, menuOpen, setSelectedProgram, setGuideOpen]);

  const chooseCategory = (next: "All" | Category) => {
    setCategory(next);
    scrollToSection("programs");
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (clamped === currentPage) return;
    setCurrentPage(clamped);
    scrollToSection("programs");
  };

  const paginationItems = getPaginationItems(currentPage, totalPages);

  const saseEnabled = saseConfig?.enabled ?? true;

  const scopedEngineMatches = recommendations
    ? recommendations.preference === "All"
      ? recommendations.engineMatches
      : recommendations.engineMatches.filter((m) => m.matchesPreference)
    : [];

  const highlyRecommended = scopedEngineMatches.filter(
    (m) => m.fitStatus === "Highly Recommended",
  );
  const qualifiedMatches = scopedEngineMatches.filter((m) => m.fitStatus === "Qualified");
  const conditionalMatches = scopedEngineMatches.filter((m) => m.fitStatus === "Conditional");
  const notQualifiedMatches = scopedEngineMatches.filter((m) => m.fitStatus === "Not Qualified");

  return (
    <div id="top">
      <header className="site-header">
        <div className="header-inner">
          <Brand compact />
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navItems.map(([label, id]) => (
              <button
                key={id}
                className={activeSection === id ? "active" : ""}
                onClick={() => scrollToSection(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            className="button button--primary header-cta"
            onClick={() => scrollToSection("programs")}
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
                scrollToSection(id);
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
              scrollToSection("programs");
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
                <span aria-hidden="true" /> Mindanao State University · Main Campus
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
                <button className="button button--bright" onClick={() => scrollToSection("programs")}>
                  Explore Programs
                </button>
                <button className="button button--soft" onClick={() => scrollToSection("paths")}>
                  Find Your Academic Path
                </button>
              </div>
              <p className="hero-note">
                <span>A clearer way to explore what comes next</span>
                <span className="hero-note-sep" aria-hidden="true">
                  ·
                </span>
                <span>Marawi City, Philippines</span>
              </p>
            </div>
            <figure className="campus reveal reveal--delay">
              <div className="campus-index">MSU · MARAWI</div>
              <div className="campus-media">
                <img
                  src={UNIPATH_ASSETS.campusHero}
                  alt="Aerial landscape view of MSU Main Campus"
                />
                <div className="campus-scrim" aria-hidden="true" />
              </div>
              <figcaption>
                <img src={UNIPATH_ASSETS.campusEmblem} alt="" />
                <span>MSU Main Campus · Marawi City</span>
                <small>Campus view</small>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="journey-strip" aria-label="How MSUPath works">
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
              eyebrow="Chapter I · Academic Paths"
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
              {CATEGORIES.map((item, index) => (
                <button
                  className={`category-card ${category === item.name ? "category-card--active" : ""}`}
                  key={item.name}
                  onClick={() => chooseCategory(item.name)}
                  aria-pressed={category === item.name}
                >
                  <span className="category-number">0{index + 1}</span>
                  <div className="category-card-icon">
                    <img src={item.icon} alt="" />
                  </div>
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
              eyebrow="Chapter II · Degree Catalog"
              title="Explore Available Programs"
              copy="Search and filter the catalog to discover a direction that feels right for you."
            />
            <div className="filters">
              <label className="search-control">
                <span className="sr-only">Search programs</span>
                <img src={UNIPATH_ASSETS.search} alt="" />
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
                  {CATEGORIES.map((item) => (
                    <option key={item.name}>{item.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Degree type</span>
                <select
                  value={degree}
                  onChange={(event) => setDegree(event.target.value as "All" | DegreeType)}
                >
                  <option value="All">All degree types</option>
                  <option value="Bachelor of Science">Bachelor of Science</option>
                  <option value="Bachelor of Arts">Bachelor of Arts</option>
                </select>
              </label>
            </div>
            <div className="results-toolbar" aria-live="polite">
              <p>
                {visiblePrograms.length > PROGRAMS_PAGE_SIZE ? (
                  <>
                    Showing{" "}
                    <strong className="tabular-nums">
                      {pageRangeStart}–{pageRangeEnd}
                    </strong>{" "}
                    of <strong className="tabular-nums">{visiblePrograms.length}</strong> programs
                  </>
                ) : (
                  <>
                    <strong className="tabular-nums">{visiblePrograms.length}</strong>{" "}
                    {visiblePrograms.length === 1 ? "program" : "programs"} found
                  </>
                )}
              </p>
              {(category !== "All" || degree !== "All" || query) && (
                <button onClick={clearFilters}>Clear all filters</button>
              )}
            </div>
            {visiblePrograms.length ? (
              <>
                <div className="program-grid">
                  {paginatedPrograms.map((program) => {
                    const courseCount = program.courses?.length ?? 0;
                    return (
                      <button
                        className="program-card"
                        key={program.id}
                        onClick={() => setSelectedProgram(program)}
                      >
                        <p className="program-category">{program.category}</p>
                        <h3>{program.name}</h3>
                        <p>{program.description}</p>
                        <small>
                          {program.degree}
                          {courseCount > 0
                            ? ` · ${courseCount} ${courseCount === 1 ? "course" : "courses"}`
                            : ""}
                        </small>
                        <strong>
                          View Program Details <img src={UNIPATH_ASSETS.arrowRight} alt="" />
                        </strong>
                      </button>
                    );
                  })}
                </div>
                {totalPages > 1 && (
                  <nav className="pagination" aria-label="Program catalog pagination">
                    <button
                      type="button"
                      className="pagination-nav"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1}
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    <div className="pagination-pages">
                      {paginationItems.map((item, index) =>
                        item === "ellipsis" ? (
                          <span
                            key={`ellipsis-${index}`}
                            className="pagination-ellipsis"
                            aria-hidden="true"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={item}
                            type="button"
                            className={`pagination-page ${item === currentPage ? "pagination-page--active" : ""}`}
                            onClick={() => handlePageChange(item)}
                            aria-current={item === currentPage ? "page" : undefined}
                            aria-label={`Page ${item}`}
                          >
                            {item}
                          </button>
                        ),
                      )}
                    </div>

                    <button
                      type="button"
                      className="pagination-nav"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= totalPages}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </>
            ) : (
              <div className="empty-state">
                <img src={UNIPATH_ASSETS.search} alt="" />
                <h3>No programs match those filters</h3>
                <p>Try a different search term or return to the full catalog.</p>
                <button className="button button--primary" onClick={clearFilters}>
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        </section>

        {saseEnabled && (
          <section id="recommendations" className="section recommendation-section">
            <div className="container recommendation-grid">
              <div>
                <SectionHeading
                  eyebrow="Chapter III · SASE Guidance"
                  title="Find Programs That Match Your Potential"
                  copy="Use your interests and SASE subject scores to evaluate weighted program fit across the catalog."
                />
                <div className="benefits">
                  <p>
                    <span>01</span>
                    <strong>Start with your SASE subtest scores</strong>
                    <small>
                      Enter Aptitude (30), English (80), Math (40), and Science (30) out of 180.
                    </small>
                  </p>
                  <p>
                    <span>02</span>
                    <strong>Weighted rule-based shortlist</strong>
                    <small>See Highly Recommended, Qualified, and Conditional matches.</small>
                  </p>
                  <p>
                    <span>03</span>
                    <strong>Confirm before deciding</strong>
                    <small>Always verify official criteria with university sources.</small>
                  </p>
                </div>
              </div>
              <form
                className="recommendation-form"
                onSubmit={(event) => {
                  setShowAllConditional(false);
                  void submitRecommendation(event);
                }}
                noValidate
              >
                <div className="form-title">
                  <span>STUDENT GUIDANCE TOOL</span>
                  <h3>Start with your SASE result</h3>
                </div>
                <label>
                  Student name <small>Optional</small>
                  <input name="name" type="text" placeholder="How should we address you?" />
                </label>

                <div className="score-subgrid">
                  <label>
                    Aptitude (0–{SASE_SUBTEST_MAX.aptitude})
                    <input
                      name="aptitude"
                      type="number"
                      min="0"
                      max={SASE_SUBTEST_MAX.aptitude}
                      step="any"
                      inputMode="decimal"
                      value={aptitudeDraft}
                      onChange={(event) => setAptitudeDraft(event.target.value)}
                      placeholder="e.g. 23"
                      aria-describedby="score-help score-error"
                    />
                  </label>
                  <label>
                    English (0–{SASE_SUBTEST_MAX.english})
                    <input
                      name="english"
                      type="number"
                      min="0"
                      max={SASE_SUBTEST_MAX.english}
                      step="any"
                      inputMode="decimal"
                      value={englishDraft}
                      onChange={(event) => setEnglishDraft(event.target.value)}
                      placeholder="e.g. 60"
                      aria-describedby="score-help score-error"
                    />
                  </label>
                  <label>
                    Math (0–{SASE_SUBTEST_MAX.math})
                    <input
                      name="math"
                      type="number"
                      min="0"
                      max={SASE_SUBTEST_MAX.math}
                      step="any"
                      inputMode="decimal"
                      value={mathDraft}
                      onChange={(event) => setMathDraft(event.target.value)}
                      placeholder="e.g. 31"
                      aria-describedby="score-help score-error"
                    />
                  </label>
                  <label>
                    Science (0–{SASE_SUBTEST_MAX.science})
                    <input
                      name="science"
                      type="number"
                      min="0"
                      max={SASE_SUBTEST_MAX.science}
                      step="any"
                      inputMode="decimal"
                      value={scienceDraft}
                      onChange={(event) => setScienceDraft(event.target.value)}
                      placeholder="e.g. 22"
                      aria-describedby="score-help score-error"
                    />
                  </label>
                </div>

                <div className="sase-total-readout" aria-live="polite">
                  <div className="sase-total-header">
                    <span>
                      Total SASE Score
                      <small id="score-help">
                        Auto-calculated from Aptitude (30) + English (80) + Math (40) + Science (30)
                      </small>
                    </span>
                    <strong>
                      {hasAnyLiveScore
                        ? `${liveTotalSase} / ${SASE_SUBTEST_MAX.total} (${livePercent}%)`
                        : `— / ${SASE_SUBTEST_MAX.total}`}
                    </strong>
                  </div>
                  <progress
                    className="sase-meter"
                    max={SASE_SUBTEST_MAX.total}
                    value={hasAnyLiveScore ? liveTotalSase : 0}
                    aria-label="Live SASE total score progress"
                  />
                </div>

                <label>
                  Preferred academic category
                  <select name="preference" defaultValue="All">
                    <option value="All">No preference yet</option>
                    {CATEGORIES.map((item) => (
                      <option key={item.name}>{item.name}</option>
                    ))}
                  </select>
                </label>
                {formError && (
                  <p className="form-error" id="score-error" role="alert">
                    {formError}
                  </p>
                )}
                <button
                  className="button button--primary form-submit"
                  disabled={isLoadingRecommendations}
                >
                  {isLoadingRecommendations ? (
                    <>
                      <span className="spinner" /> Evaluating your scores…
                    </>
                  ) : (
                    "Find Matching Programs"
                  )}
                </button>
                {recommendations && (
                  <div className="recommendation-results" aria-live="polite">
                    <strong>
                      {recommendations.studentName
                        ? `Eligibility results for ${recommendations.studentName}`
                        : "Eligibility & Shortlist Results"}
                    </strong>
                    <p>
                      Total SASE score:{" "}
                      <span className="tabular-nums font-semibold text-[#064e3b]">
                        {recommendations.assessment.totalScore} / {SASE_SUBTEST_MAX.total}
                      </span>{" "}
                      · Evaluated{" "}
                      {recommendations.preference !== "All"
                        ? `in ${recommendations.preference}`
                        : "across all categories"}
                      .
                    </p>

                    <div className="recommendation-group">
                      <div className="recommendation-group-title recommendation-group-title--pass">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Highly Recommended ({highlyRecommended.length})</span>
                      </div>
                      {highlyRecommended.length > 0 ? (
                        highlyRecommended.slice(0, 6).map((match) => (
                          <button
                            type="button"
                            key={match.program.id}
                            onClick={() => setSelectedProgram(match.program)}
                          >
                            <span className="recommendation-item-main">
                              <span className="recommendation-item-title">
                                {match.program.name}
                              </span>
                              <span className="recommendation-item-meta">
                                {match.program.category} · {match.ruleRemarks}
                              </span>
                            </span>
                            <span className="recommendation-item-score">
                              {match.weightedScore.toFixed(1)}% →
                            </span>
                          </button>
                        ))
                      ) : (
                        <p className="recommendation-empty">
                          No programs reached Highly Recommended status in this selection.
                        </p>
                      )}
                    </div>

                    {qualifiedMatches.length > 0 && (
                      <div className="recommendation-group">
                        <div className="recommendation-group-title recommendation-group-title--pass">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Qualified ({qualifiedMatches.length})</span>
                        </div>
                        {qualifiedMatches.slice(0, 6).map((match) => (
                          <button
                            type="button"
                            key={match.program.id}
                            onClick={() => setSelectedProgram(match.program)}
                          >
                            <span className="recommendation-item-main">
                              <span className="recommendation-item-title">
                                {match.program.name}
                              </span>
                              <span className="recommendation-item-meta">
                                {match.program.category} · {match.ruleRemarks}
                              </span>
                            </span>
                            <span className="recommendation-item-score">
                              {match.weightedScore.toFixed(1)}% →
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {conditionalMatches.length > 0 && (
                      <div className="recommendation-group">
                        <div className="recommendation-group-title recommendation-group-title--warn">
                          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Conditional / Bridging ({conditionalMatches.length})</span>
                        </div>
                        {(showAllConditional
                          ? conditionalMatches
                          : conditionalMatches.slice(0, 4)
                        ).map((match) => (
                          <button
                            type="button"
                            key={match.program.id}
                            onClick={() => setSelectedProgram(match.program)}
                          >
                            <span className="recommendation-item-main">
                              <span className="recommendation-item-title">
                                {match.program.name}
                              </span>
                              <span className="recommendation-item-meta">
                                {match.program.category} · {match.ruleRemarks}
                              </span>
                            </span>
                            <span className="recommendation-item-score">
                              {match.weightedScore.toFixed(1)}% →
                            </span>
                          </button>
                        ))}
                        {conditionalMatches.length > 4 && (
                          <button
                            type="button"
                            className="recommendation-toggle"
                            onClick={() => setShowAllConditional((prev) => !prev)}
                          >
                            {showAllConditional
                              ? "Show fewer conditional matches"
                              : `Show all ${conditionalMatches.length} conditional matches`}
                          </button>
                        )}
                      </div>
                    )}

                    {recommendations.nearMatches.length > 0 && (
                      <div className="recommendation-group">
                        <div className="recommendation-group-title recommendation-group-title--gap">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            SASE Cutoff Gaps ({recommendations.nearMatches.length})
                          </span>
                        </div>
                        {recommendations.nearMatches.slice(0, 4).map((match) => (
                          <button
                            type="button"
                            key={match.program.id}
                            onClick={() => setSelectedProgram(match.program)}
                          >
                            <span className="recommendation-item-main">
                              <span className="recommendation-item-title">
                                {match.program.name}
                              </span>
                              <span className="recommendation-gap">
                                {match.gaps
                                  .map(
                                    (gap) =>
                                      `${gap.label}: ${gap.actual} / ${gap.required} min (-${gap.deficit})`,
                                  )
                                  .join(" · ")}
                              </span>
                            </span>
                            <span aria-hidden="true">→</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {notQualifiedMatches.length > 0 &&
                      highlyRecommended.length === 0 &&
                      qualifiedMatches.length === 0 &&
                      conditionalMatches.length === 0 && (
                        <div className="recommendation-group">
                          <div className="recommendation-group-title recommendation-group-title--gap">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Below Subject Cutoffs ({notQualifiedMatches.length})</span>
                          </div>
                          {notQualifiedMatches.slice(0, 4).map((match) => (
                            <button
                              type="button"
                              key={match.program.id}
                              onClick={() => setSelectedProgram(match.program)}
                            >
                              <span className="recommendation-item-main">
                                <span className="recommendation-item-title">
                                  {match.program.name}
                                </span>
                                <span className="recommendation-gap">{match.ruleRemarks}</span>
                              </span>
                              <span className="recommendation-item-score">
                                {match.weightedScore.toFixed(1)}% →
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                )}
                <button type="button" className="text-button" onClick={() => setGuideOpen(true)}>
                  How recommendations work
                </button>
                <p className="disclaimer">
                  {saseConfig?.disclaimer ??
                    "Recommendations are informational only and do not indicate or guarantee admission eligibility."}
                </p>
              </form>
            </div>
          </section>
        )}

        <section id="about" className="section about-section">
          <div className="container about-grid">
            <div>
              <SectionHeading
                eyebrow="Chapter IV · About MSUPath"
                title="A clearer path to your next chapter."
                copy="MSUPath brings academic directions and program information into one welcoming space, so students can explore with curiosity and move forward with confidence."
              />
              <blockquote className="about-pullquote">
                “Every degree begins with informed curiosity—bringing official pathways, curricula,
                and SASE guidance together in one serene academic guide.”
                <cite>Mindanao State University · Marawi City</cite>
              </blockquote>
            </div>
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
              <h3>Explore MSUPath</h3>
              <button onClick={() => scrollToSection("programs")}>Programs</button>
              <button onClick={() => scrollToSection("paths")}>Academic Paths</button>
              <button onClick={() => scrollToSection("recommendations")}>SASE Resources</button>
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
            <span>© {new Date().getFullYear()} MSUPath. Educational project concept.</span>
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
            <p className="eyebrow">{selectedProgram.category.toUpperCase()}</p>
            <h2 id="program-title">{selectedProgram.name}</h2>
            <p>{selectedProgram.description}</p>
            <div className="modal-detail">
              <span>Degree type</span>
              <strong>{selectedProgram.degree}</strong>
            </div>
            {(() => {
              const reqLabels = formatScoreRequirementsSummary(selectedProgram.scoreRequirements);
              const rule = selectedProgram.scoreRule;
              return (
                <div className="modal-detail modal-detail--stacked">
                  <span>Score requirements</span>
                  <strong>
                    {reqLabels.length > 0
                      ? reqLabels.join(" · ")
                      : rule
                        ? `Total ${rule.minTotalScore}/180 · Math ${rule.minMath}/40 · Science ${rule.minScience}/30 · English ${rule.minEnglish}/80 · Aptitude ${rule.minAptitude}/30`
                        : "No specific score cutoff configured"}
                  </strong>
                </div>
              );
            })()}
            {(() => {
              const careers = selectedProgram.possibleCareers ?? [];
              return (
                <div className="modal-careers">
                  <span>Possible careers</span>
                  {careers.length > 0 ? (
                    <ul>
                      {careers.map((career) => (
                        <li key={career}>{career}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>Confirm specific career tracks with the offering college.</p>
                  )}
                </div>
              );
            })()}
            {(() => {
              const courses = selectedProgram.courses ?? [];
              const totalUnits = courses.reduce((sum, c) => sum + c.units, 0);
              return (
                <div className="modal-courses">
                  <div className="modal-courses-header">
                    <span>Cataloged courses</span>
                    {courses.length > 0 && (
                      <small>
                        {courses.length} {courses.length === 1 ? "course" : "courses"} ·{" "}
                        {totalUnits} units
                      </small>
                    )}
                  </div>
                  {courses.length > 0 ? (
                    <div className="modal-course-list">
                      {courses.map((course) => (
                        <div className="modal-course-row" key={course.id}>
                          <div className="modal-course-main">
                            <strong>
                              {course.courseCode} — {course.courseTitle}
                            </strong>
                            <small>
                              Year {course.yearLevel} · {course.semester} ·{" "}
                              {course.isMajor ? "Major" : "Core"}
                            </small>
                          </div>
                          <span className="modal-course-units">{course.units} u</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>Curriculum course entries are pending department upload.</p>
                  )}
                </div>
              );
            })()}
            <div className="data-notice">
              <strong>Reminder</strong>
              <span>
                Official curriculum, college affiliation, admission criteria, and availability
                should always be confirmed with the university.
              </span>
            </div>
            <button
              className="button button--primary"
              onClick={() => {
                setSelectedProgram(null);
                scrollToSection("recommendations");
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
            <h2 id="guide-title">
              {saseConfig?.guidanceHeadline ?? "Recommendations offer direction—not a decision."}
            </h2>
            <p>
              {saseConfig?.guidanceSummary ??
                "MSUPath uses your preferred academic category to create a shortlist from the catalog."}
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
