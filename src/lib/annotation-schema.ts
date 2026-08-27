export type FieldKey =
  | "quality_selected"
  | "pheno_period"
  | "residence"
  | "period_day"
  | "artificial_lights"
  | "feather_occ"
  | "feather_perc"
  | "ciconia_num"
  | "water_presence_class"
  | "fly_ground"
  | "activity_class"
  | "altitude"
  | "thermal_updraft"
  | "agriculture_type"
  | "foraging_habitat_group"
  | "roost_site_group"
  | "env_desc_en"
  | "remarks"
  | "spec1_name"
  | "spec1_abund"
  | "spec2_name"
  | "spec2_abund"
  | "elevation_m"
  | "is_interesting";

export type FieldDef = {
  key: FieldKey;
  label: string;
  helpTitle: string;
  help: string;
  kind: "select" | "number" | "text" | "textarea" | "toggle";
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  requiredForDone?: boolean;
};

const yn = [
  { value: "yes", label: "yes" },
  { value: "no", label: "no" },
];

export const FIELDS: Record<FieldKey, FieldDef> = {
  quality_selected: {
    key: "quality_selected",
    label: "Quality selected",
    helpTitle: "Jakość zdjęcia",
    help: "Czy fotografia zostaje w zbiorze analitycznym. Wybierz no, gdy kadr jest nieostry, zasłonięty albo nie nadaje się do opisu.",
    kind: "select",
    options: yn,
    requiredForDone: true,
  },
  pheno_period: {
    key: "pheno_period",
    label: "Phenological period",
    helpTitle: "Okres fenologiczny",
    help: "Faza cyklu rocznego: fledging (po wylocie z gniazda), pre-migratory, A_migration (jesienna wędrówka) albo Wintering.",
    kind: "select",
    options: [
      { value: "fledging", label: "fledging" },
      { value: "pre-migratory", label: "pre-migratory" },
      { value: "A_migration", label: "A_migration" },
      { value: "Wintering", label: "Wintering" },
    ],
    requiredForDone: true,
  },
  residence: {
    key: "residence",
    label: "Residence",
    helpTitle: "Pobyt / tranzyt",
    help: "yes — ptak jest na postoju lub w rewirze. no — odcinek tranzytowy / migracja.",
    kind: "select",
    options: yn,
    requiredForDone: true,
  },
  period_day: {
    key: "period_day",
    label: "Period of day",
    helpTitle: "Pora doby",
    help: "Dzień albo noc według czasu zdjęcia i oświetlenia kadru.",
    kind: "select",
    options: [
      { value: "day", label: "day" },
      { value: "night", label: "night" },
    ],
    requiredForDone: true,
  },
  artificial_lights: {
    key: "artificial_lights",
    label: "Artificial lights",
    helpTitle: "Sztuczne światło",
    help: "Zaznacz, gdy na nocnym zdjęciu widać oświetlenie sztuczne (miasto, droga, fermy, maszty).",
    kind: "toggle",
  },
  feather_occ: {
    key: "feather_occ",
    label: "Feathers visible",
    helpTitle: "Pióra w kadrze",
    help: "Czy pióra zasłaniają lub widać je w polu widzenia kamery.",
    kind: "select",
    options: yn,
    requiredForDone: true,
  },
  feather_perc: {
    key: "feather_perc",
    label: "Feather coverage (%)",
    helpTitle: "Pokrycie piórami",
    help: "Szacunkowy procent kadru zasłonięty piórami, 0–100. Przy feather_occ = no wpisz 0.",
    kind: "number",
    min: 0,
    max: 100,
    step: 1,
  },
  ciconia_num: {
    key: "ciconia_num",
    label: "Visible White Storks",
    helpTitle: "Liczba bocianów",
    help: "Liczba widocznych osobników Ciconia ciconia, w tym nosiciel kamery jeśli jest rozpoznawalny. 0 gdy nikt nie jest widoczny.",
    kind: "number",
    min: 0,
    step: 1,
    requiredForDone: true,
  },
  water_presence_class: {
    key: "water_presence_class",
    label: "Water presence",
    helpTitle: "Woda w kadrze",
    help: "Brak wody, mały zbiornik/rów albo duży akwen widoczny bezpośrednio na zdjęciu.",
    kind: "select",
    options: [
      { value: "no_water_visible", label: "no_water_visible" },
      { value: "small_water", label: "small_water" },
      { value: "large_waterbody", label: "large_waterbody" },
    ],
    requiredForDone: true,
  },
  fly_ground: {
    key: "fly_ground",
    label: "Flight state",
    helpTitle: "Lot albo grunt",
    help: "ground — na ziemi / siad. fly — w locie. uncertain — nie da się pewnie rozstrzygnąć.",
    kind: "select",
    options: [
      { value: "ground", label: "ground" },
      { value: "fly", label: "fly" },
      { value: "uncertain", label: "uncertain" },
    ],
    requiredForDone: true,
  },
  activity_class: {
    key: "activity_class",
    label: "Activity class",
    helpTitle: "Aktywność",
    help: "Główna klasa zachowania. Przy locie ustawiane automatycznie na fly.",
    kind: "select",
    options: [
      { value: "foraging", label: "foraging" },
      { value: "roosting", label: "roosting" },
      { value: "night_roosting", label: "night_roosting" },
      { value: "death", label: "death" },
      { value: "fly", label: "fly" },
    ],
  },
  altitude: {
    key: "altitude",
    label: "Altitude class",
    helpTitle: "Klasa wysokości",
    help: "Jakościowa wysokość lotu: low / medium / high, oceniana ze zdjęcia i GPS.",
    kind: "select",
    options: [
      { value: "low", label: "low" },
      { value: "medium", label: "medium" },
      { value: "high", label: "high" },
    ],
  },
  thermal_updraft: {
    key: "thermal_updraft",
    label: "Thermal updraft",
    helpTitle: "Komín termiczny",
    help: "Czy zdjęcie lub kontekst wskazuje krążenie w kominie. ? gdy niepewne.",
    kind: "select",
    options: [
      { value: "yes", label: "yes" },
      { value: "no", label: "no" },
      { value: "?", label: "?" },
    ],
  },
  agriculture_type: {
    key: "agriculture_type",
    label: "Agriculture type",
    helpTitle: "Typ rolnictwa",
    help: "Kontekst rolniczy widoczny na zdjęciu albo non_agricultural, gdy to nie uprawa.",
    kind: "select",
    options: [
      { value: "non_agricultural", label: "non_agricultural" },
      { value: "arable_unspecified", label: "arable_unspecified" },
      { value: "mixed_cropping_or_agricultural_mosaic", label: "mixed_cropping_or_agricultural_mosaic" },
      { value: "meadow_or_pasture", label: "meadow_or_pasture" },
      { value: "flooded_or_water_managed_field", label: "flooded_or_water_managed_field" },
      { value: "teff_cultivation", label: "teff_cultivation" },
      { value: "maize_cultivation", label: "maize_cultivation" },
      { value: "not_determinable", label: "not_determinable" },
    ],
  },
  foraging_habitat_group: {
    key: "foraging_habitat_group",
    label: "Foraging habitat",
    helpTitle: "Siedlisko żerowania",
    help: "Szeroka klasa siedliska, gdy aktywność to foraging.",
    kind: "select",
    options: [
      { value: "agricultural_land", label: "agricultural_land" },
      { value: "waste_disposal_site", label: "waste_disposal_site" },
      { value: "wetland_or_waterbody", label: "wetland_or_waterbody" },
      { value: "natural_or_seminatural_open_habitat", label: "natural_or_seminatural_open_habitat" },
      { value: "built_or_industrial_area", label: "built_or_industrial_area" },
    ],
  },
  roost_site_group: {
    key: "roost_site_group",
    label: "Roost site",
    helpTitle: "Miejsce noclegu / odpoczynku",
    help: "Podłoże lub konstrukcja, na której ptak odpoczywa albo nocuje.",
    kind: "select",
    options: [
      { value: "artificial_structure", label: "artificial_structure" },
      { value: "ground_open_site", label: "ground_open_site" },
      { value: "tree_or_shrub", label: "tree_or_shrub" },
      { value: "nest", label: "nest" },
      { value: "wetland_or_water_site", label: "wetland_or_water_site" },
    ],
  },
  env_desc_en: {
    key: "env_desc_en",
    label: "Environment description",
    helpTitle: "Opis środowiska",
    help: "Krótka, powtarzalna fraza po angielsku, np. arable field, nest, rocky desert.",
    kind: "text",
  },
  remarks: {
    key: "remarks",
    label: "Remarks",
    helpTitle: "Uwagi",
    help: "Wszelkie obserwacje, których nie da się zakodować w listach: obiekty, zachowanie, jakość kadru.",
    kind: "textarea",
  },
  spec1_name: {
    key: "spec1_name",
    label: "Species 1",
    helpTitle: "Gatunek towarzyszący 1",
    help: "Nazwa naukowa lub wyższa jednostka taksonomiczna widoczna na zdjęciu. Wypełniaj razem z liczebnością.",
    kind: "text",
  },
  spec1_abund: {
    key: "spec1_abund",
    label: "Species 1 abundance",
    helpTitle: "Liczebność gatunku 1",
    help: "Minimalna liczba widocznych osobników pierwszego gatunku towarzyszącego.",
    kind: "number",
    min: 1,
    step: 1,
  },
  spec2_name: {
    key: "spec2_name",
    label: "Species 2",
    helpTitle: "Gatunek towarzyszący 2",
    help: "Drugi takson widoczny na zdjęciu. Wypełniaj razem z liczebnością.",
    kind: "text",
  },
  spec2_abund: {
    key: "spec2_abund",
    label: "Species 2 abundance",
    helpTitle: "Liczebność gatunku 2",
    help: "Minimalna liczba widocznych osobników drugiego gatunku towarzyszącego.",
    kind: "number",
    min: 1,
    step: 1,
  },
  elevation_m: {
    key: "elevation_m",
    label: "Ground elevation (m)",
    helpTitle: "Wysokość terenu",
    help: "Rzędna gruntu w metrach. Wysokość nad ziemią wylicza się automatycznie z Altitude_m − Elevation_m.",
    kind: "number",
    step: 1,
  },
  is_interesting: {
    key: "is_interesting",
    label: "Interesting photo",
    helpTitle: "Ciekawe zdjęcie",
    help: "Oznacz kadry warte pokazania: nietypowe zachowanie, krajobraz, inne gatunki, ciekawostki terenowe.",
    kind: "toggle",
  },
};

export const ENV_SUGGESTIONS = [
  "field",
  "landfill",
  "landfill slope",
  "building",
  "savanna/field",
  "meadow",
  "wastewater treatment plant",
  "tree",
  "savanna/tree",
  "roof",
  "nest",
  "desert",
  "river island",
  "savanna",
  "tree/shrub",
  "semi-desert/field",
  "landfill fence",
  "dike",
  "meadow/pasture",
  "riverbank",
  "field/pasture",
  "arable field",
  "urban area",
  "dry riverbed",
  "rocky desert",
];

export const SPECIES_SUGGESTIONS = [
  "Milvus migrans",
  "Larus argentatus",
  "Corvus corax",
  "Larus sensu lato",
  "Corvus frugilegus",
  "Laridae",
  "Milvus sp",
  "Larus sp",
  "Egretta garzetta",
  "Ardea alba",
  "Homo sapiens",
  "Sturnus vulgaris",
  "Canis familiaris",
  "Grus grus",
  "Ardeidae",
  "Mycteria ibis",
  "Corvus rhipidurus",
  "Threskiornis aethiopicus",
  "Circus aeruginosus",
  "Equus asinus",
];

export type Completeness = "optional" | "missing" | "error" | "ok";

export type AnnotationDraft = Record<string, string | number | boolean | null>;

function empty(v: unknown) {
  return v === null || v === undefined || v === "";
}

export function derivedHeight(altitudeM: number | null, elevationM: number | null) {
  if (altitudeM == null || elevationM == null || !Number.isFinite(altitudeM) || !Number.isFinite(elevationM)) {
    return { above: null as number | null, heightClass: null as number | null };
  }
  const above = Math.round((altitudeM - elevationM) * 100) / 100;
  return { above, heightClass: Math.max(0, Math.floor(above / 100) * 100) };
}

export function applyConditional(values: AnnotationDraft): AnnotationDraft {
  const next = { ...values };
  if (next.feather_occ === "no") next.feather_perc = 0;
  if (next.period_day !== "night") next.artificial_lights = null;
  if (next.fly_ground === "fly") {
    next.activity_class = "fly";
    next.agriculture_type = null;
    next.foraging_habitat_group = null;
    next.roost_site_group = null;
  } else if (next.fly_ground === "ground") {
    next.altitude = null;
    next.thermal_updraft = null;
    if (next.activity_class === "fly") next.activity_class = null;
    if (next.activity_class === "foraging") next.roost_site_group = null;
    else if (next.activity_class === "roosting" || next.activity_class === "night_roosting") {
      next.foraging_habitat_group = null;
    } else {
      next.foraging_habitat_group = null;
      next.roost_site_group = null;
    }
  }
  return next;
}

export function fieldVisible(key: FieldKey, values: AnnotationDraft) {
  const quality = values.quality_selected;
  const detailed = quality !== "no";
  if (key === "artificial_lights") return values.period_day === "night";
  if (["feather_occ", "feather_perc", "ciconia_num", "water_presence_class", "fly_ground"].includes(key)) {
    return detailed;
  }
  if (key === "altitude") return detailed && (values.fly_ground === "fly" || values.fly_ground === "uncertain");
  if (key === "thermal_updraft") return detailed && values.fly_ground === "fly";
  if (key === "agriculture_type") return detailed && values.fly_ground === "ground";
  if (key === "activity_class") return detailed && values.fly_ground !== "fly";
  if (key === "foraging_habitat_group") {
    return detailed && values.fly_ground === "ground" && values.activity_class === "foraging";
  }
  if (key === "roost_site_group") {
    return (
      detailed &&
      values.fly_ground === "ground" &&
      (values.activity_class === "roosting" || values.activity_class === "night_roosting")
    );
  }
  if (["env_desc_en", "remarks", "spec1_name", "spec1_abund", "spec2_name", "spec2_abund"].includes(key)) {
    return detailed;
  }
  return true;
}

export function fieldCompleteness(
  key: FieldKey,
  values: AnnotationDraft,
  opts: { markDone: boolean },
): Completeness {
  const def = FIELDS[key];
  if (!fieldVisible(key, values)) return "ok";
  const value = values[key];
  const isEmpty = empty(value);

  if (key === "feather_perc") {
    if (values.feather_occ === "yes" && opts.markDone && isEmpty) return "error";
    if (value != null && (Number(value) < 0 || Number(value) > 100)) return "error";
    if (isEmpty) return opts.markDone ? "missing" : "optional";
    return "ok";
  }
  if ((key === "spec1_name" || key === "spec1_abund") && (!empty(values.spec1_name) !== !empty(values.spec1_abund))) {
    return "error";
  }
  if ((key === "spec2_name" || key === "spec2_abund") && (!empty(values.spec2_name) !== !empty(values.spec2_abund))) {
    return "error";
  }

  const requiredNow =
    opts.markDone &&
    values.quality_selected !== "no" &&
    (def.requiredForDone ||
      (key === "altitude" && values.fly_ground === "fly") ||
      (key === "activity_class" && values.fly_ground === "ground") ||
      (key === "agriculture_type" && values.fly_ground === "ground") ||
      (key === "foraging_habitat_group" && values.activity_class === "foraging") ||
      (key === "roost_site_group" &&
        (values.activity_class === "roosting" || values.activity_class === "night_roosting")));

  if (requiredNow && isEmpty) return "error";
  if (isEmpty) return def.requiredForDone ? "missing" : "optional";
  return "ok";
}

export function sectionCompleteness(
  keys: FieldKey[],
  values: AnnotationDraft,
  markDone: boolean,
): Completeness {
  const states = keys.filter((k) => fieldVisible(k, values)).map((k) => fieldCompleteness(k, values, { markDone }));
  if (states.includes("error")) return "error";
  if (states.includes("missing")) return "missing";
  if (states.every((s) => s === "ok")) return "ok";
  return "optional";
}

export function validateAnnotation(values: AnnotationDraft, markDone: boolean) {
  const errors: { key: FieldKey; message: string }[] = [];
  (Object.keys(FIELDS) as FieldKey[]).forEach((key) => {
    const state = fieldCompleteness(key, values, { markDone });
    if (state === "error") {
      errors.push({ key, message: `${FIELDS[key].label} wymaga poprawy albo uzupełnienia.` });
    }
  });
  return errors;
}

export const SECTIONS: { id: string; title: string; keys: FieldKey[] }[] = [
  {
    id: "select",
    title: "Wybór i okres",
    keys: ["quality_selected", "pheno_period", "residence", "period_day", "artificial_lights", "is_interesting"],
  },
  {
    id: "image",
    title: "Obraz i osobniki",
    keys: ["feather_occ", "feather_perc", "ciconia_num", "water_presence_class"],
  },
  {
    id: "behaviour",
    title: "Zachowanie",
    keys: [
      "fly_ground",
      "activity_class",
      "altitude",
      "thermal_updraft",
      "agriculture_type",
      "foraging_habitat_group",
      "roost_site_group",
    ],
  },
  { id: "env", title: "Środowisko i uwagi", keys: ["env_desc_en", "remarks"] },
  {
    id: "species",
    title: "Inne gatunki",
    keys: ["spec1_name", "spec1_abund", "spec2_name", "spec2_abund"],
  },
  { id: "height", title: "Wysokość i telemetry", keys: ["elevation_m"] },
];
