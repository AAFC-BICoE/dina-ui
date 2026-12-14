import {
  Determination,
  MaterialSample,
  Organism
} from "../../../types/collection-api";

/**
 * Comma separated string with all of the scientific names of the organisms.
 *
 * isTarget and isPrimary are used to find the specific scientific name. If multiple
 * primary determinations are found then a comma separated list is supplied.
 *
 * @param materialSample A material sample.
 * @returns Empty string if no organism or no scientific names can be found.
 */
export function getScientificNames(materialSample: MaterialSample) {
  const organisms = materialSample.organism as Organism[];
  if (!organisms) return "";
  const targetOrganism: Organism | undefined = organisms?.find(
    (organism) => organism.isTarget === true
  );

  let determinations: Determination[] = [];

  // Check if a target organism is found or if all the organisms will need to be checked.
  if (targetOrganism?.determination) {
    determinations = determinations.concat(targetOrganism.determination);
  } else {
    organisms.forEach((organism) => {
      if (organism?.determination) {
        determinations = determinations.concat(organism.determination);
      }
    });
  }
  return getDeterminations(determinations);
}

export function getDeterminations(determinations: Determination[] | undefined) {
  if (!determinations) {
    return "";
  }
  const scientificNames: string[] = [];
  determinations.forEach((determination) => {
    if (determination) {
      if (determination.isPrimary) {
        if (determination.scientificName) {
          scientificNames.push(determination.scientificName);
        } else if (determination.verbatimScientificName) {
          scientificNames.push(determination.verbatimScientificName);
        }
      }
    }
  });

  return scientificNames.join(", ");
}

/** Maximum length of the organism remarks preview. */
export const ORGANISM_REMARKS_PREVIEW_LENGTH = 120;

/**
 * Builds a compact summary of an individual organism.
 * Prefer the primary determination, but retain available
 * scientific names when no named primary determination exists.
 */
export function getOrganismSummary(organism?: Organism | null) {
  const determinations = organism?.determination ?? [];

  const getName = (determination?: Determination | null) =>
    determination?.verbatimScientificName?.trim() ||
    determination?.scientificName?.trim() ||
    "";

  const primaryName = getName(
    determinations.find((det) => det?.isPrimary && getName(det))
  );

  const scientificName =
    primaryName || determinations.map(getName).find(Boolean) || "";

  const bodyPartValue = organism?.managedAttributes?.["body_part"];
  const bodyPart =
    typeof bodyPartValue === "string" ? bodyPartValue.trim() : "";

  const remarks = organism?.remarks?.replace(/\s+/g, " ").trim() ?? "";

  const remarksPreview =
    remarks.length > ORGANISM_REMARKS_PREVIEW_LENGTH
      ? remarks.slice(0, ORGANISM_REMARKS_PREVIEW_LENGTH - 1).trimEnd() + "…"
      : remarks;

  return {
    scientificName,
    bodyPart,
    remarksPreview,
    isTarget: organism?.isTarget === true
  };
}
