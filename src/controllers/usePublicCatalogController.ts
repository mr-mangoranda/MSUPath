import { useEffect, useMemo, useState, type FormEvent } from "react";
import { filterPrograms } from "../models/catalogModel";
import type { Category, DegreeType, ProgramRecord, SaseConfig } from "../models/types";
import { catalogService } from "../services/catalogService";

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
  const [recommendations, setRecommendations] = useState<ProgramRecord[] | null>(null);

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
    const rawScore = data.get("score");
    const score = Number(rawScore);
    const preference = data.get("preference") as "All" | Category;

    if (!rawScore || !Number.isFinite(score) || score < 0) {
      setFormError("Enter a valid non-negative number exactly as it appears on your SASE result.");
      setRecommendations(null);
      return;
    }

    setFormError("");
    setIsLoadingRecommendations(true);
    setRecommendations(null);

    window.setTimeout(() => {
      const matches =
        preference === "All"
          ? programs.slice(0, 3)
          : programs.filter((item) => item.category === preference).slice(0, 3);
      setRecommendations(matches.length ? matches : programs.slice(0, 3));
      setIsLoadingRecommendations(false);
    }, 450);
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
