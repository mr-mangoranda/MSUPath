import { useEffect, useMemo, useState, type FormEvent } from "react";
import { buildSaseRecommendations, filterPrograms } from "../models/catalogModel";
import type {
  Category,
  DegreeType,
  ProgramRecord,
  SaseConfig,
  SaseRecommendationResult,
} from "../models/types";
import { catalogService } from "../services/catalogService";

function parseScoreField(raw: FormDataEntryValue | null): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) return null;
  return parsed;
}

export function usePublicCatalogController() {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [saseConfig, setSaseConfig] = useState<SaseConfig | null>(null);
  const [category, setCategory] = useState<"All" | Category>("All");
  const [degree, setDegree] = useState<"All" | DegreeType>("All");
  const [query, setQuery] = useState("");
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

  const clearFilters = () => {
    setCategory("All");
    setDegree("All");
    setQuery("");
  };

  const submitRecommendation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const studentName = String(data.get("name") ?? "");
    const saseScore = parseScoreField(data.get("score"));
    const aptitude = parseScoreField(data.get("aptitude"));
    const english = parseScoreField(data.get("english"));
    const math = parseScoreField(data.get("math"));
    const science = parseScoreField(data.get("science"));
    const preference = (data.get("preference") as "All" | Category) || "All";

    if (
      saseScore === null ||
      aptitude === null ||
      english === null ||
      math === null ||
      science === null
    ) {
      setFormError(
        "Enter valid non-negative scores (0–1000) for Overall SASE, Aptitude, English, Math, and Science.",
      );
      setRecommendations(null);
      return;
    }

    setFormError("");
    setIsLoadingRecommendations(true);
    setRecommendations(null);

    window.setTimeout(() => {
      const evaluated = buildSaseRecommendations(
        programs,
        { saseScore, aptitude, english, math, science },
        preference,
        studentName,
      );
      setRecommendations(evaluated);
      setIsLoadingRecommendations(false);
    }, 350);
  };

  return {
    programs,
    visiblePrograms,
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
