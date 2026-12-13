import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  FIT_STATUS_ORDER,
  SASE_SUBTEST_MAX,
  evaluateCutoffShortlist,
  filterPrograms,
} from "../models/catalogModel";
import type {
  Category,
  DegreeType,
  EngineEvaluatedMatch,
  ProgramRecord,
  SaseConfig,
  SaseRecommendationResult,
} from "../models/types";
import { catalogService } from "../services/catalogService";

function parseScoreField(raw: FormDataEntryValue | null, max: number): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) return null;
  return parsed;
}

export const PROGRAMS_PAGE_SIZE = 9;

export function usePublicCatalogController() {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [saseConfig, setSaseConfig] = useState<SaseConfig | null>(null);
  const [category, setCategoryState] = useState<"All" | Category>("All");
  const [degree, setDegreeState] = useState<"All" | DegreeType>("All");
  const [query, setQueryState] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProgram, setSelectedProgram] = useState<ProgramRecord | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [recommendations, setRecommendations] = useState<SaseRecommendationResult | null>(null);

  useEffect(() => {
    let active = true;
    catalogService
      .getPublicCatalog()
      .then((data) => {
        if (!active) return;
        setPrograms(data.programs);
        setSaseConfig(data.saseConfig);
      })
      .catch(() => {
        // Keep empty list gracefully on transient failure
      });
    return () => {
      active = false;
    };
  }, []);

  const visiblePrograms = useMemo(
    () => filterPrograms(programs, { query, category, degree }),
    [programs, query, category, degree],
  );

  const totalPages = Math.max(1, Math.ceil(visiblePrograms.length / PROGRAMS_PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * PROGRAMS_PAGE_SIZE;

  const paginatedPrograms = useMemo(
    () => visiblePrograms.slice(pageStartIndex, pageStartIndex + PROGRAMS_PAGE_SIZE),
    [visiblePrograms, pageStartIndex],
  );

  const pageRangeStart = visiblePrograms.length === 0 ? 0 : pageStartIndex + 1;
  const pageRangeEnd = Math.min(pageStartIndex + PROGRAMS_PAGE_SIZE, visiblePrograms.length);

  const setCategory = (next: "All" | Category) => {
    setCategoryState(next);
    setCurrentPage(1);
  };

  const setDegree = (next: "All" | DegreeType) => {
    setDegreeState(next);
    setCurrentPage(1);
  };

  const setQuery = (next: string) => {
    setQueryState(next);
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setCategoryState("All");
    setDegreeState("All");
    setQueryState("");
    setCurrentPage(1);
  };

  const submitRecommendation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const studentName = String(data.get("name") ?? "").trim();
    const aptitude = parseScoreField(data.get("aptitude"), SASE_SUBTEST_MAX.aptitude);
    const english = parseScoreField(data.get("english"), SASE_SUBTEST_MAX.english);
    const math = parseScoreField(data.get("math"), SASE_SUBTEST_MAX.math);
    const science = parseScoreField(data.get("science"), SASE_SUBTEST_MAX.science);
    const preference = (data.get("preference") as "All" | Category) || "All";

    if (aptitude === null || english === null || math === null || science === null) {
      setFormError(
        "Enter valid scores within each subtest limit: Aptitude (0–30), English (0–80), Math (0–40), and Science (0–30).",
      );
      setRecommendations(null);
      return;
    }

    const effectiveOverallSase = Number((aptitude + english + math + science).toFixed(2));

    setFormError("");
    setIsLoadingRecommendations(true);
    setRecommendations(null);

    try {
      const result = await catalogService.evaluateAssessment({
        studentName: studentName || "Applicant",
        preferredCategory: preference === "All" ? null : preference,
        mathScore: math,
        scienceScore: science,
        englishScore: english,
        aptitudeScore: aptitude,
      });

      const programMap = new Map(programs.map((p) => [p.id, p]));
      const engineMatches: EngineEvaluatedMatch[] = [];

      for (const rec of result.recommendations) {
        const program = programMap.get(rec.programId);
        if (!program) continue;
        engineMatches.push({
          program,
          weightedScore: rec.weightedScore,
          fitStatus: rec.fitStatus,
          ruleRemarks: rec.ruleRemarks,
          matchesPreference: preference === "All" || program.category === preference,
        });
      }

      engineMatches.sort((a, b) => {
        if (preference !== "All" && a.matchesPreference !== b.matchesPreference) {
          return a.matchesPreference ? -1 : 1;
        }
        const statusDiff =
          FIT_STATUS_ORDER.indexOf(a.fitStatus) - FIT_STATUS_ORDER.indexOf(b.fitStatus);
        if (statusDiff !== 0) return statusDiff;
        if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
        return a.program.name.localeCompare(b.program.name);
      });

      const { qualified, nearMatches } = evaluateCutoffShortlist(
        programs,
        {
          saseScore: effectiveOverallSase,
          aptitude,
          english,
          math,
          science,
        },
        preference,
      );

      setRecommendations({
        studentName: studentName,
        preference,
        assessment: result.assessment,
        persisted: result.persisted,
        engineMatches,
        qualified,
        nearMatches,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to evaluate your scores right now.",
      );
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  return {
    programs,
    visiblePrograms,
    paginatedPrograms,
    currentPage: safeCurrentPage,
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
  };
}
