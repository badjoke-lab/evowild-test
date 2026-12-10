import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";

const canvas = document.querySelector("#scene");
const loading = document.querySelector("#loading");
const raceStateEl = document.querySelector("#raceState");
const courseReadoutEl = document.querySelector("#courseReadout");
const distanceEl = document.querySelector("#distanceReadout");
const fpsEl = document.querySelector("#fpsReadout");
const speedEl = document.querySelector("#speedReadout");
const morphEl = document.querySelector("#morphReadout");
const runnerNameEl = document.querySelector("#runnerName");
const positionEl = document.querySelector("#positionReadout");
const cameraEl = document.querySelector("#cameraReadout");
const runnerSelect = document.querySelector("#runnerSelect");
const courseSelect = document.querySelector("#courseSelect");
const entryCreatureSelect = document.querySelector("#entryCreatureSelect");
const entryAgentSelect = document.querySelector("#entryAgentSelect");
const entryReadoutEl = document.querySelector("#entryReadout");
const entryCompareButton = document.querySelector("#entryCompareButton");
const entryComparisonPanelEl = document.querySelector("#entryComparisonPanel");
const entryComparisonBodyEl = document.querySelector("#entryComparisonBody");
const entryAgentComparisonEl = document.querySelector("#entryAgentComparison");
const entryComparisonSummaryEl = document.querySelector("#entryComparisonSummary");
const entryComparisonCloseButton = document.querySelector("#entryComparisonClose");
const pauseButton = document.querySelector("#pauseButton");
const restartButton = document.querySelector("#restartButton");
const resultPanel = document.querySelector("#resultPanel");
const winnerNameEl = document.querySelector("#winnerName");
const winningTimeEl = document.querySelector("#winningTime");
const resultRaceTimeEl = document.querySelector("#resultRaceTime");
const resultDistanceLabelEl = document.querySelector("#resultDistanceLabel");
const resultListEl = document.querySelector("#resultList");
const startSequenceEl = document.querySelector("#startSequence");
const startSequenceLabelEl = document.querySelector("#startSequenceLabel");
const agentPanelEl = document.querySelector("#agentPanel");
const agentTargetSelect = document.querySelector("#agentTargetSelect");
const staminaReadoutEl = document.querySelector("#staminaReadout");
const fatigueReadoutEl = document.querySelector("#fatigueReadout");
const pressureReadoutEl = document.querySelector("#pressureReadout");
const creatureStateReadoutEl = document.querySelector("#creatureStateReadout");
const agentResponseReadoutEl = document.querySelector("#agentResponseReadout");
const agentResultEl = document.querySelector("#agentResult");
const agentHistoryReadoutEl = document.querySelector("#agentHistoryReadout");
const agentVersionReadoutEl = document.querySelector("#agentVersionReadout");
const agentVersionEvalReadoutEl = document.querySelector("#agentVersionEvalReadout");
const agentEvolveButton = document.querySelector("#agentEvolveButton");
const agentOwnerReadoutEl = document.querySelector("#agentOwnerReadout");
const agentCompatibilityReadoutEl = document.querySelector("#agentCompatibilityReadout");
const agentOwnerInputEl = document.querySelector("#agentOwnerInput");
const agentTransferButton = document.querySelector("#agentTransferButton");
const agentFeedbackEl = document.querySelector("#agentFeedback");
const agentFeedbackMetaEl = document.querySelector("#agentFeedbackMeta");
const agentFeedbackCommandEl = document.querySelector("#agentFeedbackCommand");
const agentFeedbackResultEl = document.querySelector("#agentFeedbackResult");
const agentAutoButton = document.querySelector("#agentAutoButton");
const agentCommandButtons = [...document.querySelectorAll("[data-agent-command]")];
const cameraButtons = [...document.querySelectorAll(".cam")];

const LANE_COUNT = 9;
const LANE_WIDTH = 2.55;
const TRACK_WIDTH = LANE_COUNT * LANE_WIDTH + 5;
const RUNNER_COUNT = 18;
const params = new URLSearchParams(window.location.search);
const INSPECT_MODE = params.get("inspect") === "1";
const SIMPLIFIED_GAIT_PAGE = window.location.pathname.includes("/preview-motion-first-gait/");
const SIMPLIFIED_RACE_PAGE = window.location.pathname.includes("/preview-motion-first-race/");

const RACE_COURSE_PROFILES = {
  "sprint-800-v1": {
    id: "sprint-800-v1",
    label: "SPRINT 800",
    surface: "FIRM",
    trackColor: 0x3a4146,
    distance: 800,
    morphPaceFit: { S: 0.990, P: 1.025, E: 0.985, A: 0.992 },
    staminaDrainFit: { S: 1.02, P: 1.00, E: 0.98, A: 1.00 },
    fatigueBuildFit: { S: 1.00, P: 0.98, E: 0.96, A: 0.98 }
  },
  "heavy-1200-v1": {
    id: "heavy-1200-v1",
    label: "HEAVY 1200",
    surface: "HEAVY",
    trackColor: 0x51463a,
    distance: 1200,
    morphPaceFit: { S: 0.958, P: 1.045, E: 0.995, A: 0.985 },
    staminaDrainFit: { S: 1.08, P: 0.90, E: 0.98, A: 1.02 },
    fatigueBuildFit: { S: 1.12, P: 0.78, E: 0.96, A: 1.00 }
  },
  "balanced-1600-v1": {
    id: "balanced-1600-v1",
    label: "BALANCED 1600",
    surface: "FIRM",
    trackColor: 0x3a4146,
    distance: 1600,
    morphPaceFit: { S: 0.966, P: 1.020, E: 1.000, A: 1.007 },
    staminaDrainFit: { S: 1.00, P: 1.00, E: 1.00, A: 1.00 },
    fatigueBuildFit: { S: 1.00, P: 1.00, E: 1.00, A: 1.00 }
  },
  "endurance-2400-v1": {
    id: "endurance-2400-v1",
    label: "ENDURANCE 2400",
    surface: "FIRM",
    trackColor: 0x3a4146,
    distance: 2400,
    morphPaceFit: { S: 0.955, P: 1.000, E: 1.025, A: 0.992 },
    staminaDrainFit: { S: 1.14, P: 1.06, E: 0.82, A: 0.96 },
    fatigueBuildFit: { S: 1.20, P: 1.08, E: 0.72, A: 0.92 }
  }
};
const REQUESTED_COURSE_ID = params.get("course") || "balanced-1600-v1";
const RACE_COURSE_PROFILE =
  SIMPLIFIED_RACE_PAGE
    ? RACE_COURSE_PROFILES[REQUESTED_COURSE_ID] ||
      RACE_COURSE_PROFILES["balanced-1600-v1"]
    : RACE_COURSE_PROFILES["balanced-1600-v1"];
const RACE_DISTANCE = RACE_COURSE_PROFILE.distance;
const WORLD_END = Math.max(1800, RACE_DISTANCE + 200);
const SIMULATION_RATE = SIMPLIFIED_RACE_PAGE
  ? Math.min(4, Math.max(1, Number(params.get("simRate")) || 1))
  : 1;
const ENTRY_AGENT_PROFILES = {
  "balanced-v1": {
    key: "balanced-v1",
    id: "AGENT-01",
    name: "Pulse",
    creator: "badjoke-lab",
    currentOwner: "LOCAL-PLAYER",
    version: 1,
    strategy: "BALANCED",
    strategyDefinition: "CONSERVE opening, neutral middle, PUSH final",
    intent: { PUSH: 1.00, CONSERVE: 1.00 },
    versions: {
      1: {
        strategyDefinition: "CONSERVE opening, neutral middle, PUSH final",
        intent: { PUSH: 1.00, CONSERVE: 1.00 }
      },
      2: {
        strategyDefinition: "CONSERVE to 18%, pressure-aware middle, PUSH from 72%",
        intent: { PUSH: 1.02, CONSERVE: 1.02 }
      }
    }
  },
  "attack-v1": {
    key: "attack-v1",
    id: "AGENT-02",
    name: "Surge",
    creator: "badjoke-lab",
    currentOwner: "LOCAL-PLAYER",
    version: 1,
    strategy: "ATTACK",
    strategyDefinition: "PUSH opening, react to pressure, PUSH from 58%",
    intent: { PUSH: 1.08, CONSERVE: 0.92 },
    versions: {
      1: {
        strategyDefinition: "PUSH opening, react to pressure, PUSH from 58%",
        intent: { PUSH: 1.08, CONSERVE: 0.92 }
      },
      2: {
        strategyDefinition: "PUSH opening, recover at 46% fatigue, PUSH from 64%",
        intent: { PUSH: 1.07, CONSERVE: 1.00 }
      }
    }
  },
  "control-v1": {
    key: "control-v1",
    id: "AGENT-03",
    name: "Anchor",
    creator: "badjoke-lab",
    currentOwner: "LOCAL-PLAYER",
    version: 1,
    strategy: "CONTROL",
    strategyDefinition: "CONSERVE to 58%, PUSH only in late phase",
    intent: { PUSH: 0.94, CONSERVE: 1.08 },
    versions: {
      1: {
        strategyDefinition: "CONSERVE to 58%, PUSH only in late phase",
        intent: { PUSH: 0.94, CONSERVE: 1.08 }
      },
      2: {
        strategyDefinition: "CONSERVE to 52%, pressure-aware neutral, PUSH from 80%",
        intent: { PUSH: 0.97, CONSERVE: 1.10 }
      }
    }
  }
};
const AGENT_HISTORY_STORAGE_KEY = "evowild.motionFirst.agentHistory.v1";

function getAgentVersionSpec(profile, version) {
  return (
    profile.versions?.[version] || {
      strategyDefinition: profile.strategyDefinition,
      intent: profile.intent
    }
  );
}

function getAgentMaxVersion(profile) {
  return Math.max(
    profile.version,
    ...Object.keys(profile.versions || {}).map((value) => Number(value))
  );
}

function defaultAgentEntityRecord(profile) {
  return {
    agentId: profile.id,
    name: profile.name,
    creator: profile.creator,
    currentOwner: profile.currentOwner,
    currentVersion: profile.version,
    activeVersion: profile.version,
    strategy: profile.strategy,
    strategyDefinition: profile.strategyDefinition,
    versionHistory: [
      {
        version: profile.version,
        strategy: profile.strategy,
        strategyDefinition: getAgentVersionSpec(profile, profile.version).strategyDefinition
      }
    ],
    ownershipHistory: [
      {
        owner: profile.currentOwner,
        source: "prototype-initial-owner"
      }
    ],
    raceHistory: [],
    winResultHistory: [],
    compatibilityHistory: [],
    versionEvaluations: []
  };
}

function loadAgentEntityLedger() {
  const seed = Object.fromEntries(
    Object.values(ENTRY_AGENT_PROFILES).map((profile) => [
      profile.id,
      defaultAgentEntityRecord(profile)
    ])
  );
  if (!SIMPLIFIED_RACE_PAGE) return seed;

  try {
    const raw = window.localStorage.getItem(AGENT_HISTORY_STORAGE_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw);
    Object.values(ENTRY_AGENT_PROFILES).forEach((profile) => {
      const stored = parsed?.[profile.id];
      if (!stored) return;
      seed[profile.id] = {
        ...defaultAgentEntityRecord(profile),
        ...stored,
        agentId: profile.id,
        name: profile.name,
        creator: profile.creator,
        currentOwner: stored.currentOwner || profile.currentOwner,
        currentVersion: Math.min(
          getAgentMaxVersion(profile),
          Math.max(profile.version, Number(stored.currentVersion) || profile.version)
        ),
        activeVersion: Math.min(
          getAgentMaxVersion(profile),
          Math.max(
            profile.version,
            Number(stored.activeVersion) ||
              (() => {
                const latestVersion = Math.min(
                  getAgentMaxVersion(profile),
                  Math.max(profile.version, Number(stored.currentVersion) || profile.version)
                );
                const evalKey = `${latestVersion - 1}->${latestVersion}`;
                const evaluation = Array.isArray(stored.versionEvaluations)
                  ? stored.versionEvaluations.find((row) => row.key === evalKey)
                  : null;
                return evaluation?.status === "PROMOTE"
                  ? latestVersion
                  : Math.max(profile.version, latestVersion - 1);
              })()
          )
        ),
        strategy: profile.strategy,
        strategyDefinition: getAgentVersionSpec(
          profile,
          Math.min(
            getAgentMaxVersion(profile),
            Math.max(profile.version, Number(stored.currentVersion) || profile.version)
          )
        ).strategyDefinition,
        versionHistory: Array.isArray(stored.versionHistory)
          ? stored.versionHistory
          : defaultAgentEntityRecord(profile).versionHistory,
        ownershipHistory: Array.isArray(stored.ownershipHistory)
          ? stored.ownershipHistory
          : defaultAgentEntityRecord(profile).ownershipHistory,
        raceHistory: Array.isArray(stored.raceHistory) ? stored.raceHistory : [],
        winResultHistory: Array.isArray(stored.winResultHistory)
          ? stored.winResultHistory
          : [],
        compatibilityHistory: Array.isArray(stored.compatibilityHistory)
          ? stored.compatibilityHistory
          : [],
        versionEvaluations: Array.isArray(stored.versionEvaluations)
          ? stored.versionEvaluations
          : []
      };
    });
    return seed;
  } catch {
    return seed;
  }
}

let agentEntityLedger = loadAgentEntityLedger();
let agentHistoryRecordedForRace = false;

function saveAgentEntityLedger() {
  if (!SIMPLIFIED_RACE_PAGE) return;
  try {
    window.localStorage.setItem(
      AGENT_HISTORY_STORAGE_KEY,
      JSON.stringify(agentEntityLedger)
    );
  } catch {
    // Storage persistence is non-critical to race execution.
  }
}

function getEntryAgentEntityRecord() {
  return (
    agentEntityLedger[ENTRY_AGENT_PROFILE.id] ||
    defaultAgentEntityRecord(ENTRY_AGENT_PROFILE)
  );
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function buildAgentVersionEvaluation(record, baselineVersion, candidateVersion) {
  const baselineRaces = record.raceHistory.filter(
    (race) => race.version === baselineVersion
  );
  const candidateRaces = record.raceHistory.filter(
    (race) => race.version === candidateVersion
  );

  const keyFor = (race) =>
    `${race.courseId}|${race.morph}|${race.fieldSize}`;
  const group = (races) => {
    const map = new Map();
    races.forEach((race) => {
      const key = keyFor(race);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(race);
    });
    return map;
  };

  const baselineByKey = group(baselineRaces);
  const candidateByKey = group(candidateRaces);
  const pairs = [];

  baselineByKey.forEach((baselineRows, key) => {
    const candidateRows = candidateByKey.get(key);
    if (!candidateRows?.length) return;

    const baselineTime = average(baselineRows.map((race) => race.time));
    const candidateTime = average(candidateRows.map((race) => race.time));
    const baselineRank = average(baselineRows.map((race) => race.rank));
    const candidateRank = average(candidateRows.map((race) => race.rank));
    const sample = baselineRows[0];

    pairs.push({
      key,
      courseId: sample.courseId,
      morph: sample.morph,
      fieldSize: sample.fieldSize,
      baselineTime: Number(baselineTime.toFixed(3)),
      candidateTime: Number(candidateTime.toFixed(3)),
      timeDeltaPct: Number(
        (((candidateTime - baselineTime) / baselineTime) * 100).toFixed(3)
      ),
      baselineRank: Number(baselineRank.toFixed(3)),
      candidateRank: Number(candidateRank.toFixed(3)),
      rankDelta: Number((candidateRank - baselineRank).toFixed(3))
    });
  });

  const avgTimeDeltaPct = pairs.length
    ? Number(average(pairs.map((pair) => pair.timeDeltaPct)).toFixed(3))
    : 0;
  const avgRankDelta = pairs.length
    ? Number(average(pairs.map((pair) => pair.rankDelta)).toFixed(3))
    : 0;

  let status = "NEED_MORE_DATA";
  if (pairs.length >= 2) {
    if (avgTimeDeltaPct <= -0.5 && avgRankDelta <= -0.5) {
      status = "PROMOTE";
    } else if (avgTimeDeltaPct >= 0.5 && avgRankDelta >= 0.5) {
      status = "REJECT";
    } else {
      status = "HOLD";
    }
  }

  return {
    baselineVersion,
    candidateVersion,
    status,
    requiredMatches: 2,
    matchedConditions: pairs.length,
    avgTimeDeltaPct,
    avgRankDelta,
    pairs
  };
}

function updateAgentVersionEvaluation(record) {
  if (!record || record.currentVersion <= 1) return null;

  const baselineVersion = record.currentVersion - 1;
  const candidateVersion = record.currentVersion;
  const evaluation = buildAgentVersionEvaluation(
    record,
    baselineVersion,
    candidateVersion
  );
  const key =
    `${evaluation.baselineVersion}->${evaluation.candidateVersion}`;
  const existingIndex = record.versionEvaluations.findIndex(
    (row) => row.key === key
  );
  const storedEvaluation = {
    key,
    ...evaluation,
    updatedAfterRaceCount: record.raceHistory.length
  };

  if (existingIndex >= 0) {
    record.versionEvaluations[existingIndex] = storedEvaluation;
  } else {
    record.versionEvaluations.push(storedEvaluation);
  }

  if (storedEvaluation.status === "PROMOTE") {
    record.activeVersion = candidateVersion;
  } else if (
    storedEvaluation.status === "HOLD" ||
    storedEvaluation.status === "REJECT"
  ) {
    record.activeVersion = baselineVersion;
  } else {
    record.activeVersion = candidateVersion;
  }

  return storedEvaluation;
}

function getCurrentAgentVersionEvaluation(record) {
  if (!record || record.currentVersion <= 1) return null;
  const key = `${record.currentVersion - 1}->${record.currentVersion}`;
  return (
    record.versionEvaluations.find((row) => row.key === key) ||
    buildAgentVersionEvaluation(record, record.currentVersion - 1, record.currentVersion)
  );
}

function syncEntryAgentHistoryUi() {
  if (!SIMPLIFIED_RACE_PAGE) return;
  const record = getEntryAgentEntityRecord();
  const races = record.raceHistory.length;
  const wins = record.winResultHistory.filter((result) => result.rank === 1).length;

  if (agentHistoryReadoutEl) {
    agentHistoryReadoutEl.textContent =
      record.activeVersion === record.currentVersion
        ? `${record.agentId} v${record.currentVersion} · ${races} RACES · ${wins} WINS`
        : `${record.agentId} LATEST v${record.currentVersion} · ACTIVE v${record.activeVersion} · ${races} RACES`;
  }
  if (agentOwnerReadoutEl) {
    agentOwnerReadoutEl.textContent =
      `CREATOR ${record.creator} · OWNER ${record.currentOwner}`;
  }
  if (agentOwnerInputEl && document.activeElement !== agentOwnerInputEl) {
    agentOwnerInputEl.value = record.currentOwner;
  }

  const versionRaces = record.raceHistory.filter(
    (race) => race.version === record.currentVersion
  );
  const versionWins = versionRaces.filter((race) => race.rank === 1).length;
  const maxVersion = getAgentMaxVersion(ENTRY_AGENT_PROFILE);
  const nextVersion = record.currentVersion + 1;
  const canEvolve =
    nextVersion <= maxVersion && versionRaces.length > 0;

  if (agentVersionReadoutEl) {
    agentVersionReadoutEl.textContent =
      `v${record.currentVersion}: ${versionRaces.length} RACES · ${versionWins} WINS`;
  }
  if (agentEvolveButton) {
    agentEvolveButton.disabled = !canEvolve;
    agentEvolveButton.textContent =
      nextVersion <= maxVersion ? `EVOLVE v${nextVersion}` : "MAX VERSION";
  }

  const versionEvaluation = getCurrentAgentVersionEvaluation(record);
  if (agentVersionEvalReadoutEl) {
    if (!versionEvaluation) {
      agentVersionEvalReadoutEl.textContent = "EVAL: NOT STARTED";
      agentVersionEvalReadoutEl.dataset.status = "NOT_STARTED";
    } else if (versionEvaluation.status === "NEED_MORE_DATA") {
      agentVersionEvalReadoutEl.textContent =
        `EVAL v${versionEvaluation.baselineVersion}→v${versionEvaluation.candidateVersion}: NEED ${versionEvaluation.requiredMatches} MATCHES · ${versionEvaluation.matchedConditions}/${versionEvaluation.requiredMatches}`;
      agentVersionEvalReadoutEl.dataset.status = "NEED_MORE_DATA";
    } else {
      const signTime = versionEvaluation.avgTimeDeltaPct > 0 ? "+" : "";
      const signRank = versionEvaluation.avgRankDelta > 0 ? "+" : "";
      agentVersionEvalReadoutEl.textContent =
        `EVAL v${versionEvaluation.baselineVersion}→v${versionEvaluation.candidateVersion}: ${versionEvaluation.status} · ΔTIME ${signTime}${versionEvaluation.avgTimeDeltaPct.toFixed(2)}% · ΔRANK ${signRank}${versionEvaluation.avgRankDelta.toFixed(2)}`;
      agentVersionEvalReadoutEl.dataset.status = versionEvaluation.status;
    }
  }

  const versionSummary = {};
  record.versionHistory.forEach((versionRow) => {
    const rows = record.raceHistory.filter(
      (race) => race.version === versionRow.version
    );
    versionSummary[versionRow.version] = {
      races: rows.length,
      wins: rows.filter((race) => race.rank === 1).length
    };
  });

  canvas.dataset.entryAgentCreator = record.creator;
  canvas.dataset.entryAgentCurrentOwner = record.currentOwner;
  canvas.dataset.entryAgentVersion = String(record.currentVersion);
  canvas.dataset.entryAgentActiveVersion = String(record.activeVersion);
  canvas.dataset.entryAgentRaceCount = String(races);
  canvas.dataset.entryAgentWinCount = String(wins);
  canvas.dataset.entryAgentVersionHistoryCount =
    String(record.versionHistory.length);
  canvas.dataset.entryAgentCurrentVersionRaceCount =
    String(versionRaces.length);
  canvas.dataset.entryAgentCurrentVersionWinCount =
    String(versionWins);
  canvas.dataset.entryAgentMaxVersion = String(maxVersion);
  canvas.dataset.entryAgentCanEvolve = canEvolve ? "1" : "0";
  canvas.dataset.entryAgentVersionSummary = JSON.stringify(versionSummary);
  canvas.dataset.entryAgentVersionEvaluationStatus =
    versionEvaluation?.status || "NOT_STARTED";
  canvas.dataset.entryAgentVersionEvaluationMatches =
    String(versionEvaluation?.matchedConditions || 0);
  canvas.dataset.entryAgentVersionEvaluationTimeDeltaPct =
    String(versionEvaluation?.avgTimeDeltaPct || 0);
  canvas.dataset.entryAgentVersionEvaluationRankDelta =
    String(versionEvaluation?.avgRankDelta || 0);
  canvas.dataset.entryAgentVersionEvaluation =
    versionEvaluation ? JSON.stringify(versionEvaluation) : "";
  canvas.dataset.entryAgentOwnershipHistoryCount =
    String(record.ownershipHistory.length);
  canvas.dataset.entryAgentOwnershipHistory =
    JSON.stringify(record.ownershipHistory);
  canvas.dataset.entryAgentCompatibilityHistoryCount =
    String(record.compatibilityHistory.length);
  canvas.dataset.entryAgentLastRace =
    races > 0 ? JSON.stringify(record.raceHistory[races - 1]) : "";
}

function normalizeAgentOwnerId(value) {
  const normalized = String(value || "").trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(normalized)
    ? normalized
    : null;
}

function transferEntryAgentOwnership(nextOwnerValue) {
  if (!SIMPLIFIED_RACE_PAGE) return false;
  if (raceStarted && !finished) {
    canvas.dataset.entryAgentTransferResult = "RACE_IN_PROGRESS";
    return false;
  }

  const nextOwner = normalizeAgentOwnerId(nextOwnerValue);
  const record = getEntryAgentEntityRecord();
  if (!nextOwner || nextOwner === record.currentOwner) {
    canvas.dataset.entryAgentTransferResult =
      !nextOwner ? "INVALID_OWNER" : "NO_CHANGE";
    syncEntryAgentHistoryUi();
    return false;
  }

  const previousOwner = record.currentOwner;
  record.currentOwner = nextOwner;
  record.ownershipHistory.push({
    from: previousOwner,
    to: nextOwner,
    owner: nextOwner,
    version: record.activeVersion || record.currentVersion,
    racesAtTransfer: record.raceHistory.length,
    source: "local-prototype-transfer"
  });

  agentEntityLedger[record.agentId] = record;
  saveAgentEntityLedger();

  const entryRunner = runners[ENTRY_RUNNER_ID];
  if (entryRunner?.agent) {
    entryRunner.agent.currentOwner = nextOwner;
  }

  canvas.dataset.entryAgentTransferResult = "TRANSFERRED";
  canvas.dataset.entryAgentLastTransfer = `${previousOwner}->${nextOwner}`;
  syncEntryAgentHistoryUi();
  return true;
}

function evolveEntryAgentVersion() {
  if (!SIMPLIFIED_RACE_PAGE) return false;

  const record = getEntryAgentEntityRecord();
  const currentVersion = record.currentVersion;
  const nextVersion = currentVersion + 1;
  const maxVersion = getAgentMaxVersion(ENTRY_AGENT_PROFILE);
  const currentVersionRaces = record.raceHistory.filter(
    (race) => race.version === currentVersion
  );

  if (nextVersion > maxVersion || currentVersionRaces.length === 0) {
    syncEntryAgentHistoryUi();
    return false;
  }

  const spec = getAgentVersionSpec(ENTRY_AGENT_PROFILE, nextVersion);
  record.currentVersion = nextVersion;
  record.activeVersion = nextVersion;
  record.strategy = ENTRY_AGENT_PROFILE.strategy;
  record.strategyDefinition = spec.strategyDefinition;
  if (!record.versionHistory.some((row) => row.version === nextVersion)) {
    record.versionHistory.push({
      version: nextVersion,
      strategy: ENTRY_AGENT_PROFILE.strategy,
      strategyDefinition: spec.strategyDefinition,
      evolvedFrom: currentVersion,
      source: "post-race-local-evolution",
      priorVersionRaces: currentVersionRaces.length,
      priorVersionWins: currentVersionRaces.filter((race) => race.rank === 1).length
    });
  }

  updateAgentVersionEvaluation(record);
  agentEntityLedger[record.agentId] = record;
  saveAgentEntityLedger();
  syncEntryAgentHistoryUi();
  canvas.dataset.entryAgentLastEvolution =
    `v${currentVersion}->v${nextVersion}`;
  return true;
}

function recordEntryAgentRace(finalOrder) {
  if (
    !SIMPLIFIED_RACE_PAGE ||
    agentHistoryRecordedForRace ||
    !finalOrder.length
  ) {
    return;
  }

  const entryRunner = runners[ENTRY_RUNNER_ID];
  const rank =
    finalOrder.findIndex((runner) => runner.id === ENTRY_RUNNER_ID) + 1;
  if (!entryRunner || rank <= 0 || !Number.isFinite(entryRunner.finishTime)) return;

  const record = getEntryAgentEntityRecord();
  const raceRecord = {
    raceId: `race-${Date.now()}`,
    courseId: RACE_COURSE_PROFILE.id,
    distance: RACE_DISTANCE,
    runnerId: entryRunner.id,
    morph: entryRunner.morph,
    rank,
    fieldSize: RUNNER_COUNT,
    time: Number(entryRunner.finishTime.toFixed(3)),
    strategy: entryRunner.agent?.strategy || ENTRY_AGENT_PROFILE.strategy,
    strategyDefinition:
      entryRunner.agent?.strategyDefinition || ENTRY_AGENT_PROFILE.strategyDefinition,
    version: entryRunner.agent?.version || getEntryAgentEntityRecord().currentVersion,
    ownerAtRace: record.currentOwner,
    auto: agentAutoEnabled,
    commandHistory: [...(entryRunner.agent?.autoHistory || [])]
  };
  const resultRecord = {
    raceId: raceRecord.raceId,
    rank,
    won: rank === 1,
    time: raceRecord.time,
    courseId: raceRecord.courseId,
    version: raceRecord.version,
    ownerAtRace: raceRecord.ownerAtRace
  };
  const pairCompatibility = getAgentCreatureCompatibilitySnapshot(
    entryRunner.agent,
    entryRunner.morph
  );
  const observedMeanResponse =
    entryRunner.agent.compatResponseDuration > 0
      ? entryRunner.agent.compatResponseIntegral /
        entryRunner.agent.compatResponseDuration
      : 0;
  const observedPushResponse =
    entryRunner.agent.compatPushResponseDuration > 0
      ? entryRunner.agent.compatPushResponseIntegral /
        entryRunner.agent.compatPushResponseDuration
      : 0;
  const observedConserveResponse =
    entryRunner.agent.compatConserveResponseDuration > 0
      ? entryRunner.agent.compatConserveResponseIntegral /
        entryRunner.agent.compatConserveResponseDuration
      : 0;

  const compatibilityRecord = {
    raceId: raceRecord.raceId,
    agentId: entryRunner.agent.entityId || entryRunner.agent.id,
    strategy: entryRunner.agent.strategy,
    morph: entryRunner.morph,
    courseId: RACE_COURSE_PROFILE.id,
    coursePaceFit: Number(
      (RACE_COURSE_PROFILE.morphPaceFit?.[entryRunner.morph] ?? 1).toFixed(3)
    ),
    version: raceRecord.version,
    ownerAtRace: raceRecord.ownerAtRace,
    pairScore: Number(pairCompatibility.score.toFixed(3)),
    pushCompatibility: Number(pairCompatibility.push.toFixed(3)),
    conserveCompatibility: Number(pairCompatibility.conserve.toFixed(3)),
    observedMeanResponse: Number(observedMeanResponse.toFixed(3)),
    observedPushResponse: Number(observedPushResponse.toFixed(3)),
    observedConserveResponse: Number(observedConserveResponse.toFixed(3)),
    responseSeconds: Number(entryRunner.agent.compatResponseDuration.toFixed(3)),
    pushResponseSeconds: Number(
      entryRunner.agent.compatPushResponseDuration.toFixed(3)
    ),
    conserveResponseSeconds: Number(
      entryRunner.agent.compatConserveResponseDuration.toFixed(3)
    ),
    rank,
    time: raceRecord.time
  };

  record.raceHistory.push(raceRecord);
  record.winResultHistory.push(resultRecord);
  record.compatibilityHistory.push(compatibilityRecord);
  updateAgentVersionEvaluation(record);
  agentEntityLedger[record.agentId] = record;
  agentHistoryRecordedForRace = true;
  saveAgentEntityLedger();
  syncEntryAgentHistoryUi();
  syncEntryAgentCreatureCompatibilityUi();
}

const parsedEntryRunner = Number.parseInt(params.get("entry") || "0", 10);
const ENTRY_RUNNER_ID = Number.isInteger(parsedEntryRunner)
  ? Math.min(RUNNER_COUNT - 1, Math.max(0, parsedEntryRunner))
  : 0;
const REQUESTED_ENTRY_AGENT_KEY = params.get("entryAgent") || "balanced-v1";
const ENTRY_AGENT_PROFILE =
  ENTRY_AGENT_PROFILES[REQUESTED_ENTRY_AGENT_KEY] ||
  ENTRY_AGENT_PROFILES["balanced-v1"];
const INITIAL_AGENT_AUTO_ENABLED =
  SIMPLIFIED_RACE_PAGE && params.get("agentAuto") === "1";
const FINISH_REVIEW_MODE =
  SIMPLIFIED_RACE_PAGE && params.get("finishReview") === "1";
const FULL_DIRECTOR_REVIEW_MODE =
  SIMPLIFIED_RACE_PAGE && params.get("fullDirectorReview") === "1";
const SIMPLIFIED_LANE = SIMPLIFIED_GAIT_PAGE || SIMPLIFIED_RACE_PAGE;
const MOTION_REVIEW_MODE = params.get("motion") === "1" || SIMPLIFIED_GAIT_PAGE;
const REVIEW_MORPH = (params.get("morph") || "S").toUpperCase();
const LAUNCH_TIMING_REVIEW =
  params.get("launchTimingReview") === "1" &&
  MOTION_REVIEW_MODE &&
  REVIEW_MORPH === "S";
const KIMODO_LAUNCH_REVIEW =
  params.get("kimodoLaunch") === "1" &&
  LAUNCH_TIMING_REVIEW;
const LAUNCH_TIMING_HOLD =
  params.get("launchTimingHold") === "1" &&
  LAUNCH_TIMING_REVIEW;

const KIMODO_SPRINT_LAUNCH_ENVELOPE = [
  0.07225362957858801, 0.07225362957858801, 0.14650437173974648,
  0.24248040701179635, 0.3498072309753495, 0.5166831226580241,
  0.5342212097340723, 0.6684344121911941, 0.7202867774932302,
  0.7202867774932302, 0.7408702401846188, 0.7560634647489939,
  0.8430514204992784, 0.8430514204992784, 1.0, 1.0,
  1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
  1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0
];
const KIMODO_SPRINT_SOURCE_DURATION = 5.966666666666667;
let kimodoLaunchReviewEpoch = null;
let launchTimingPauseAt = null;

if (LAUNCH_TIMING_REVIEW) {
  window.__pauseLaunchTimingReviewAt = (seconds) => {
    const value = Number(seconds);
    launchTimingPauseAt = Number.isFinite(value) ? Math.max(0, value) : null;
    canvas.dataset.launchTimingPausedAt = "";
  };
}
if (KIMODO_LAUNCH_REVIEW) {
  window.__resetKimodoLaunchReview = () => {
    kimodoLaunchReviewEpoch = raceTime;
  };
}

function sampleKimodoLaunchEnvelope(seconds) {
  const t01 = THREE.MathUtils.clamp(
    seconds / KIMODO_SPRINT_SOURCE_DURATION,
    0,
    1
  );
  const scaled = t01 * (KIMODO_SPRINT_LAUNCH_ENVELOPE.length - 1);
  const i0 = Math.floor(scaled);
  const i1 = Math.min(KIMODO_SPRINT_LAUNCH_ENVELOPE.length - 1, i0 + 1);
  const alpha = scaled - i0;
  return THREE.MathUtils.lerp(
    KIMODO_SPRINT_LAUNCH_ENVELOPE[i0],
    KIMODO_SPRINT_LAUNCH_ENVELOPE[i1],
    alpha
  );
}

function sampleKimodoLaunchDrive(seconds) {
  // Use the slope of the generated speed-establishment envelope, not the
  // humanoid pose itself. Limit the effect to the launch window so a later
  // source-curve bump cannot create a second creature launch.
  const dt = 0.18;
  const before = sampleKimodoLaunchEnvelope(Math.max(0, seconds - dt));
  const after = sampleKimodoLaunchEnvelope(seconds + dt);
  const rate = Math.max(0, (after - before) / (2 * dt));
  const normalized = THREE.MathUtils.clamp(rate / 0.72, 0, 1);
  const lateFade = 1 - THREE.MathUtils.smoothstep(seconds, 1.5, 2.5);
  return normalized * lateFade;
}
const PROXY_REVIEW_RUNNER_PARAM = params.get("proxyReviewRunner");
const PROXY_REVIEW_RUNNER =
  PROXY_REVIEW_RUNNER_PARAM === null
    ? null
    : Number.parseInt(PROXY_REVIEW_RUNNER_PARAM, 10);
const VISUAL_SWAP_MORPH = (params.get("visualSwap") || "").toUpperCase();
const VISUAL_SWAP_RUNNER_PARAM = params.get("visualSwapRunner");
const VISUAL_SWAP_RUNNER =
  VISUAL_SWAP_RUNNER_PARAM === null
    ? 0
    : Number.parseInt(VISUAL_SWAP_RUNNER_PARAM, 10);
const VISUAL_SWAP_ENABLED =
  SIMPLIFIED_RACE_PAGE && VISUAL_SWAP_MORPH === "S";
const START_REVIEW_MODE =
  SIMPLIFIED_RACE_PAGE && params.get("startReview") === "1";
const AGENT_BALANCE_REVIEW_MODE =
  SIMPLIFIED_RACE_PAGE && params.get("agentBalanceReview") === "1";
const POSITIONING_REVIEW_MODE =
  SIMPLIFIED_RACE_PAGE && params.get("positioningReview") === "1";
const POSITIONING_REVIEW_MORPH =
  (params.get("positioningReviewMorph") || "").toUpperCase();
const POSITIONING_REVIEW_TIGHT =
  SIMPLIFIED_RACE_PAGE && params.get("positioningReviewTight") === "1";
const START_SEQUENCE_ENABLED =
  SIMPLIFIED_RACE_PAGE &&
  params.get("skipStart") !== "1" &&
  !FINISH_REVIEW_MODE &&
  !FULL_DIRECTOR_REVIEW_MODE &&
  PROXY_REVIEW_RUNNER === null &&
  !INSPECT_MODE &&
  !MOTION_REVIEW_MODE;
const TAU = Math.PI * 2;
const AGENT_COMMAND_DURATION = 8.0;
const AGENT_FEEDBACK_HOLD = 2.4;
const START_PAIR_OFFSET = 0.62;
const START_LINE_Z = -1.25;
const START_MERGE_BEGIN = 28;
const START_MERGE_END = 115;
function initializeCourseUi() {
  if (!SIMPLIFIED_RACE_PAGE) return;

  if (courseReadoutEl) {
    courseReadoutEl.textContent = RACE_COURSE_PROFILE.label;
  }
  if (resultDistanceLabelEl) {
    resultDistanceLabelEl.textContent =
      `${RACE_DISTANCE} m FINAL CLASSIFICATION`;
  }

  if (courseSelect) {
    courseSelect.replaceChildren();
    Object.values(RACE_COURSE_PROFILES).forEach((profile) => {
      const option = document.createElement("option");
      option.value = profile.id;
      option.textContent = profile.label;
      courseSelect.append(option);
    });
    courseSelect.value = RACE_COURSE_PROFILE.id;
  }

  canvas.dataset.courseSelectorReady = courseSelect ? "1" : "0";
  canvas.dataset.courseSelectorOptions = Object.keys(RACE_COURSE_PROFILES).join(",");
}

function applyEntryAgentProfile(runner) {
  if (!runner?.agent) return;
  const record = getEntryAgentEntityRecord();
  const activeVersion = record.activeVersion || record.currentVersion;
  const versionSpec = getAgentVersionSpec(ENTRY_AGENT_PROFILE, activeVersion);

  runner.agent.entityId = ENTRY_AGENT_PROFILE.id;
  runner.agent.entityName = ENTRY_AGENT_PROFILE.name;
  runner.agent.creator = ENTRY_AGENT_PROFILE.creator;
  runner.agent.currentOwner = record.currentOwner;
  runner.agent.version = activeVersion;
  runner.agent.profileKey = ENTRY_AGENT_PROFILE.key;
  runner.agent.strategy = ENTRY_AGENT_PROFILE.strategy;
  runner.agent.strategyDefinition = versionSpec.strategyDefinition;
  runner.agent.intent = { ...versionSpec.intent };
}

function buildEntryComparisonRows() {
  if (!SIMPLIFIED_RACE_PAGE || !runners.length) return [];

  const record = getEntryAgentEntityRecord();
  const activeVersion = record.activeVersion || record.currentVersion;
  const versionSpec = getAgentVersionSpec(ENTRY_AGENT_PROFILE, activeVersion);
  const comparisonAgent = {
    entityId: ENTRY_AGENT_PROFILE.id,
    strategy: ENTRY_AGENT_PROFILE.strategy,
    version: activeVersion,
    intent: { ...versionSpec.intent }
  };

  return runners
    .map((runner) => {
      const courseFit =
        RACE_COURSE_PROFILE.morphPaceFit?.[runner.morph] ?? 1;
      const pair =
        getAgentCreatureCompatibilitySnapshot(comparisonAgent, runner.morph);
      const paceBias = runner.speedBias;
      const projectedPace =
        runner.cfg.baseSpeed * paceBias * courseFit;
      const staminaBias = runner.staminaBias;
      const staminaDrainFit =
        RACE_COURSE_PROFILE.staminaDrainFit?.[runner.morph] ?? 1;
      const staminaDrainIndex = staminaDrainFit / staminaBias;
      const fitIndex = courseFit * pair.score;
      const raceIndex = fitIndex * paceBias;

      const history = record.raceHistory.filter(
        (race) => race.runnerId === runner.id
      );
      const wins = history.filter((race) => race.rank === 1).length;
      const avgRank = history.length
        ? average(history.map((race) => race.rank))
        : null;

      const observedRows = record.compatibilityHistory.filter(
        (row) =>
          row.agentId === ENTRY_AGENT_PROFILE.id &&
          row.morph === runner.morph &&
          row.version === activeVersion &&
          Number.isFinite(row.observedMeanResponse)
      );
      const observedMean = observedRows.length
        ? average(observedRows.map((row) => row.observedMeanResponse))
        : null;

      return {
        id: runner.id,
        name: runner.name,
        morph: runner.morph,
        morphLabel: MORPHS[runner.morph].label,
        courseFit,
        pairFit: pair.score,
        paceBias,
        projectedPace,
        staminaBias,
        staminaDrainIndex,
        observedMean,
        fitIndex,
        raceIndex,
        races: history.length,
        wins,
        avgRank
      };
    })
    .sort((a, b) => {
      const raceDelta = b.raceIndex - a.raceIndex;
      if (Math.abs(raceDelta) > 1e-9) return raceDelta;

      if (a.races || b.races) {
        const aRank = a.avgRank ?? Number.POSITIVE_INFINITY;
        const bRank = b.avgRank ?? Number.POSITIVE_INFINITY;
        if (aRank !== bRank) return aRank - bRank;
        if (a.wins !== b.wins) return b.wins - a.wins;
      }
      return a.id - b.id;
    });
}

function buildEntryAgentComparisonRows() {
  if (!SIMPLIFIED_RACE_PAGE || !runners.length) return [];

  const entryRunner = runners[ENTRY_RUNNER_ID] || runners[0];
  const courseFit =
    RACE_COURSE_PROFILE.morphPaceFit?.[entryRunner.morph] ?? 1;

  return Object.values(ENTRY_AGENT_PROFILES)
    .map((profile) => {
      const record =
        agentEntityLedger[profile.id] || defaultAgentEntityRecord(profile);
      const activeVersion = record.activeVersion || record.currentVersion;
      const versionSpec = getAgentVersionSpec(profile, activeVersion);
      const comparisonAgent = {
        entityId: profile.id,
        strategy: profile.strategy,
        version: activeVersion,
        intent: { ...versionSpec.intent }
      };
      const pair =
        getAgentCreatureCompatibilitySnapshot(comparisonAgent, entryRunner.morph);
      const fitIndex = courseFit * pair.score;

      const history = record.raceHistory.filter(
        (race) => race.runnerId === entryRunner.id
      );
      const wins = history.filter((race) => race.rank === 1).length;
      const avgRank = history.length
        ? average(history.map((race) => race.rank))
        : null;

      const observedRows = record.compatibilityHistory.filter(
        (row) =>
          row.agentId === profile.id &&
          row.morph === entryRunner.morph &&
          row.version === activeVersion &&
          Number.isFinite(row.observedMeanResponse)
      );
      const observedMean = observedRows.length
        ? average(observedRows.map((row) => row.observedMeanResponse))
        : null;

      const evaluation =
        record.currentVersion > 1
          ? getCurrentAgentVersionEvaluation(record)
          : null;

      return {
        key: profile.key,
        id: profile.id,
        name: profile.name,
        strategy: profile.strategy,
        activeVersion,
        pairFit: pair.score,
        observedMean,
        fitIndex,
        races: history.length,
        wins,
        avgRank,
        evaluationStatus: evaluation?.status || "NOT_STARTED"
      };
    })
    .sort((a, b) => {
      const fitDelta = b.fitIndex - a.fitIndex;
      if (Math.abs(fitDelta) > 1e-9) return fitDelta;

      if (a.races || b.races) {
        const aRank = a.avgRank ?? Number.POSITIVE_INFINITY;
        const bRank = b.avgRank ?? Number.POSITIVE_INFINITY;
        if (aRank !== bRank) return aRank - bRank;
        if (a.wins !== b.wins) return b.wins - a.wins;
      }

      return a.id.localeCompare(b.id);
    });
}

function renderEntryAgentComparison() {
  if (!SIMPLIFIED_RACE_PAGE || !entryAgentComparisonEl) return;

  const rows = buildEntryAgentComparisonRows();
  entryAgentComparisonEl.replaceChildren();

  rows.forEach((row, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "entry-agent-option";
    card.dataset.entryAgentCandidate = row.key;
    card.dataset.agentId = row.id;
    card.dataset.fitIndex = row.fitIndex.toFixed(3);
    card.dataset.rank = String(index + 1);
    if (row.key === ENTRY_AGENT_PROFILE.key) card.classList.add("selected");

    const title = document.createElement("span");
    title.className = "entry-agent-option-title";
    title.textContent =
      `${row.id} · ${row.name} · v${row.activeVersion}`;

    const strategy = document.createElement("strong");
    strategy.textContent = row.strategy;

    const fit = document.createElement("span");
    fit.textContent =
      `PAIR ${Math.round(row.pairFit * 100)}% · INDEX ${row.fitIndex.toFixed(3)}`;

    const observed = document.createElement("span");
    observed.textContent =
      row.observedMean === null
        ? "OBS —"
        : `OBS ${Math.round(row.observedMean * 100)}%`;

    const history = document.createElement("span");
    history.textContent = row.races
      ? `${row.races}R · ${row.wins}W · AVG ${row.avgRank.toFixed(1)}`
      : "NO HISTORY";

    const evaluation = document.createElement("small");
    evaluation.textContent = `EVAL ${row.evaluationStatus}`;

    card.append(title, strategy, fit, observed, history, evaluation);
    card.addEventListener("click", () => {
      reloadRaceSetupParam("entryAgent", row.key);
    });
    entryAgentComparisonEl.append(card);
  });

  const best = rows[0];
  canvas.dataset.entryAgentComparisonReady =
    rows.length === Object.keys(ENTRY_AGENT_PROFILES).length ? "1" : "0";
  canvas.dataset.entryAgentComparisonRowCount = String(rows.length);
  canvas.dataset.entryAgentComparisonBestKey = best?.key || "";
  canvas.dataset.entryAgentComparisonBestId = best?.id || "";
  canvas.dataset.entryAgentComparisonBestIndex =
    best ? best.fitIndex.toFixed(3) : "";
  canvas.dataset.entryAgentComparisonRanking = JSON.stringify(
    rows.map((row, index) => ({
      rank: index + 1,
      key: row.key,
      id: row.id,
      strategy: row.strategy,
      activeVersion: row.activeVersion,
      pairFit: Number(row.pairFit.toFixed(3)),
      observedMean:
        row.observedMean === null
          ? null
          : Number(row.observedMean.toFixed(3)),
      races: row.races,
      wins: row.wins,
      avgRank:
        row.avgRank === null ? null : Number(row.avgRank.toFixed(3)),
      evaluationStatus: row.evaluationStatus,
      fitIndex: Number(row.fitIndex.toFixed(3))
    }))
  );
}

function renderEntryComparison() {
  if (!SIMPLIFIED_RACE_PAGE || !entryComparisonBodyEl) return;

  renderEntryAgentComparison();

  const rows = buildEntryComparisonRows();
  entryComparisonBodyEl.replaceChildren();

  rows.forEach((row, index) => {
    const tr = document.createElement("tr");
    tr.dataset.runnerId = String(row.id);
    tr.dataset.morph = row.morph;
    tr.dataset.fitIndex = row.fitIndex.toFixed(3);
    tr.dataset.raceIndex = row.raceIndex.toFixed(3);
    tr.dataset.paceBias = row.paceBias.toFixed(3);
    tr.dataset.staminaBias = row.staminaBias.toFixed(3);
    tr.dataset.staminaDrainIndex = row.staminaDrainIndex.toFixed(3);
    tr.dataset.rank = String(index + 1);
    if (row.id === ENTRY_RUNNER_ID) tr.classList.add("selected");

    const candidate = document.createElement("td");
    candidate.className = "entry-compare-candidate";
    const candidateButton = document.createElement("button");
    candidateButton.type = "button";
    candidateButton.dataset.entryCandidate = String(row.id);

    const candidateName = document.createElement("strong");
    candidateName.textContent = row.name;
    const candidateMorph = document.createElement("small");
    candidateMorph.textContent = `${row.morph} / ${row.morphLabel}`;
    candidateButton.append(candidateName, candidateMorph);
    candidateButton.addEventListener("click", () => {
      reloadRaceSetupParam("entry", String(row.id));
    });
    candidate.append(candidateButton);

    const course = document.createElement("td");
    course.textContent = `×${row.courseFit.toFixed(3)}`;

    const pair = document.createElement("td");
    pair.textContent = `${Math.round(row.pairFit * 100)}%`;

    const pace = document.createElement("td");
    pace.textContent =
      `×${row.paceBias.toFixed(3)} · ${row.projectedPace.toFixed(1)}m/s`;

    const stamina = document.createElement("td");
    stamina.textContent =
      `×${row.staminaBias.toFixed(3)} · drain ×${row.staminaDrainIndex.toFixed(3)}`;

    const observed = document.createElement("td");
    observed.textContent =
      row.observedMean === null
        ? "—"
        : `${Math.round(row.observedMean * 100)}%`;

    const history = document.createElement("td");
    history.textContent = row.races
      ? `${row.races}R · ${row.wins}W · AVG ${row.avgRank.toFixed(1)}`
      : "NO HISTORY";

    const indexCell = document.createElement("td");
    indexCell.className = "entry-compare-index";
    indexCell.textContent =
      `${row.raceIndex.toFixed(3)} / ${row.fitIndex.toFixed(3)}`;

    tr.append(candidate, course, pair, pace, stamina, observed, history, indexCell);
    entryComparisonBodyEl.append(tr);
  });

  const best = rows[0];
  if (entryComparisonSummaryEl && best) {
    entryComparisonSummaryEl.textContent =
      `BEST RACE INDEX: ${best.name} · ${best.morph} · ${best.raceIndex.toFixed(3)} · heuristic only`;
  }

  canvas.dataset.entryComparisonReady =
    rows.length === RUNNER_COUNT ? "1" : "0";
  canvas.dataset.entryComparisonRowCount = String(rows.length);
  canvas.dataset.entryComparisonBestRunner = best ? String(best.id) : "";
  canvas.dataset.entryComparisonBestMorph = best?.morph || "";
  canvas.dataset.entryComparisonBestIndex =
    best ? best.fitIndex.toFixed(3) : "";
  canvas.dataset.entryComparisonBestRaceIndex =
    best ? best.raceIndex.toFixed(3) : "";
  canvas.dataset.entryComparisonRanking = JSON.stringify(
    rows.map((row, index) => ({
      rank: index + 1,
      id: row.id,
      morph: row.morph,
      courseFit: Number(row.courseFit.toFixed(3)),
      pairFit: Number(row.pairFit.toFixed(3)),
      paceBias: Number(row.paceBias.toFixed(3)),
      projectedPace: Number(row.projectedPace.toFixed(3)),
      staminaBias: Number(row.staminaBias.toFixed(3)),
      staminaDrainIndex: Number(row.staminaDrainIndex.toFixed(3)),
      observedMean:
        row.observedMean === null
          ? null
          : Number(row.observedMean.toFixed(3)),
      races: row.races,
      wins: row.wins,
      avgRank:
        row.avgRank === null ? null : Number(row.avgRank.toFixed(3)),
      fitIndex: Number(row.fitIndex.toFixed(3)),
      raceIndex: Number(row.raceIndex.toFixed(3))
    }))
  );
}

function setEntryComparisonOpen(open) {
  if (!entryComparisonPanelEl) return;
  const next = Boolean(open);
  entryComparisonPanelEl.classList.toggle("hidden", !next);
  entryComparisonPanelEl.setAttribute(
    "aria-hidden",
    next ? "false" : "true"
  );
  if (entryCompareButton) {
    entryCompareButton.classList.toggle("active", next);
    entryCompareButton.setAttribute(
      "aria-expanded",
      next ? "true" : "false"
    );
  }
  canvas.dataset.entryComparisonOpen = next ? "1" : "0";
  if (next) renderEntryComparison();
}

function initializeRaceEntryUi() {
  if (!SIMPLIFIED_RACE_PAGE) return;

  const entryRunner = runners[ENTRY_RUNNER_ID] || runners[0];
  applyEntryAgentProfile(entryRunner);

  if (entryCreatureSelect) {
    entryCreatureSelect.replaceChildren();
    runners.forEach((runner) => {
      const option = document.createElement("option");
      option.value = String(runner.id);
      option.textContent =
        `${runner.name} · ${runner.morph} / ${MORPHS[runner.morph].label}`;
      entryCreatureSelect.append(option);
    });
    entryCreatureSelect.value = String(entryRunner.id);
  }

  if (entryAgentSelect) {
    entryAgentSelect.replaceChildren();
    Object.values(ENTRY_AGENT_PROFILES).forEach((profile) => {
      const option = document.createElement("option");
      option.value = profile.key;
      option.textContent =
        `${profile.id} · ${profile.name} / ${profile.strategy}`;
      entryAgentSelect.append(option);
    });
    entryAgentSelect.value = ENTRY_AGENT_PROFILE.key;
  }

  const paceFit =
    RACE_COURSE_PROFILE.morphPaceFit?.[entryRunner.morph] ?? 1;
  if (entryReadoutEl) {
    entryReadoutEl.textContent =
      `ENTRY ${entryRunner.name} · ${entryRunner.morph} · ${ENTRY_AGENT_PROFILE.name} · COURSE ×${paceFit.toFixed(3)} · PACE ×${entryRunner.speedBias.toFixed(3)} · STAM ×${entryRunner.staminaBias.toFixed(3)}`;
  }

  canvas.dataset.entryReady = "1";
  canvas.dataset.entryRunnerId = String(entryRunner.id);
  canvas.dataset.entryRunnerMorph = entryRunner.morph;
  canvas.dataset.entryAgentId = ENTRY_AGENT_PROFILE.id;
  canvas.dataset.entryAgentName = ENTRY_AGENT_PROFILE.name;
  canvas.dataset.entryAgentStrategy = entryRunner.agent.strategy;
  canvas.dataset.entryAgentStrategyDefinition =
    entryRunner.agent.strategyDefinition;
  canvas.dataset.entryAgentActiveVersion =
    String(entryRunner.agent.version);
  canvas.dataset.entryCourseFit = paceFit.toFixed(3);
  canvas.dataset.entryPaceBias = entryRunner.speedBias.toFixed(3);
  canvas.dataset.entryProjectedPace =
    (entryRunner.cfg.baseSpeed * entryRunner.speedBias * paceFit).toFixed(3);
  canvas.dataset.entryStaminaBias = entryRunner.staminaBias.toFixed(3);
  canvas.dataset.entryStaminaDrainIndex =
    (
      (RACE_COURSE_PROFILE.staminaDrainFit?.[entryRunner.morph] ?? 1) /
      entryRunner.staminaBias
    ).toFixed(3);
  syncEntryAgentHistoryUi();
  syncEntryAgentCreatureCompatibilityUi();
  renderEntryComparison();
}

const AGENT_COMPATIBILITY = {
  S: { PUSH: 1.00, CONSERVE: 0.70 },
  P: { PUSH: 0.94, CONSERVE: 0.76 },
  E: { PUSH: 0.76, CONSERVE: 1.00 },
  A: { PUSH: 0.88, CONSERVE: 0.90 }
};

function getAgentCreatureCompatibilitySnapshot(agent, morph) {
  const base = AGENT_COMPATIBILITY[morph] || { PUSH: 0, CONSERVE: 0 };
  const intent = agent?.intent || { PUSH: 1, CONSERVE: 1 };
  const push = THREE.MathUtils.clamp(base.PUSH * (intent.PUSH ?? 1), 0, 1.12);
  const conserve = THREE.MathUtils.clamp(
    base.CONSERVE * (intent.CONSERVE ?? 1),
    0,
    1.12
  );
  const strategy = agent?.strategy || "BALANCED";
  const weights =
    strategy === "ATTACK"
      ? { PUSH: 0.70, CONSERVE: 0.30 }
      : strategy === "CONTROL"
        ? { PUSH: 0.30, CONSERVE: 0.70 }
        : { PUSH: 0.50, CONSERVE: 0.50 };
  const score = push * weights.PUSH + conserve * weights.CONSERVE;

  return {
    morph,
    strategy,
    version: agent?.version || 1,
    push,
    conserve,
    score
  };
}

function syncEntryAgentCreatureCompatibilityUi() {
  if (!SIMPLIFIED_RACE_PAGE) return;
  const runner = runners[ENTRY_RUNNER_ID];
  if (!runner?.agent) return;

  const snapshot = getAgentCreatureCompatibilitySnapshot(
    runner.agent,
    runner.morph
  );
  const record = getEntryAgentEntityRecord();
  const historyRows = record.compatibilityHistory.filter(
    (row) =>
      row.morph === runner.morph &&
      row.agentId === (runner.agent.entityId || runner.agent.id) &&
      row.version === runner.agent.version
  );
  const observedRows = historyRows.filter(
    (row) => Number.isFinite(row.observedMeanResponse)
  );
  const observedMean = observedRows.length
    ? average(observedRows.map((row) => row.observedMeanResponse))
    : null;

  if (agentCompatibilityReadoutEl) {
    agentCompatibilityReadoutEl.textContent =
      `PAIR ${runner.morph} ${Math.round(snapshot.score * 100)}% · PUSH ${Math.round(snapshot.push * 100)}% · CONSERVE ${Math.round(snapshot.conserve * 100)}%` +
      (observedMean === null ? "" : ` · OBS ${Math.round(observedMean * 100)}%`);
  }

  canvas.dataset.entryAgentCreatureCompatMorph = runner.morph;
  canvas.dataset.entryAgentCreatureCompatScore = snapshot.score.toFixed(3);
  canvas.dataset.entryAgentCreaturePushCompat = snapshot.push.toFixed(3);
  canvas.dataset.entryAgentCreatureConserveCompat = snapshot.conserve.toFixed(3);
  canvas.dataset.entryAgentCreatureCompatHistoryCount =
    String(historyRows.length);
  canvas.dataset.entryAgentCreatureObservedMean =
    observedMean === null ? "" : observedMean.toFixed(3);
}

function createRunnerAgentState(id) {
  return {
    id: `AGENT-${String(id + 1).padStart(2, "0")}`,
    entityId: `AGENT-${String(id + 1).padStart(2, "0")}`,
    entityName: "Field Agent",
    profileKey: "balanced-v1",
    strategy: "FIELD",
    strategyDefinition: "Manual command only",
    intent: { PUSH: 1.00, CONSERVE: 1.00 },
    version: 1,
    autoNextDecisionAt: 0,
    autoCommandCount: 0,
    autoPushCount: 0,
    autoConserveCount: 0,
    autoHistory: [],
    compatResponseIntegral: 0,
    compatResponseDuration: 0,
    compatPushResponseIntegral: 0,
    compatPushResponseDuration: 0,
    compatConserveResponseIntegral: 0,
    compatConserveResponseDuration: 0,
    lastCommandSource: "NONE",
    command: "NEUTRAL",
    commandIssuedAt: -999,
    commandUntil: -999,
    response: 0,
    lastResult: "NEUTRAL",
    commandFactor: 1,
    fatigueFactor: 1,
    effectiveFactor: 1
  };
}

const S_GAIT = {
  baseY: 1.60,
  reviewBaseY: 2.16,
  minStrideWorld: 3.8,
  maxStrideWorld: 6.2,
  stance: 0.22,
  swingLift: 0.52,
  chestBaseZ: 0.58,
  pelvisBaseZ: -0.70,
  chestBaseY: 0.01,
  pelvisBaseY: -0.05
};

const HUNYUAN_S_ASSETS = {
  inspect: {
    id: "hunyuan-s-lod2",
    url: "/evowild-test/models/evowild-s/source-lod2.glb",
    targetHeight: 2.95,
    animated: false
  },
  focus: {
    id: "hunyuan-s-rigged-v5",
    url: "/evowild-test/models/evowild-s/focus-rigged-v5.glb",
    targetHeight: 2.85,
    animated: true
  },
  race: {
    id: "hunyuan-s-lod4-rigged-v5",
    url: "/evowild-test/models/evowild-s/race-lod4-rigged-v5.glb",
    targetHeight: 2.55,
    animated: true
  }
};

const sAssetLoader = new GLTFLoader();
let activeSAssetKey = null;
let activeSAsset = null;
let raceVisualSwapAsset = null;

function chooseHunyuanSAssetKey() {
  if (INSPECT_MODE && REVIEW_MORPH === "S") return "inspect";
  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "S") return "focus";
  return "race";
}

async function prepareRaceVisualSwapAsset() {
  if (!VISUAL_SWAP_ENABLED) {
    raceVisualSwapAsset = null;
    if (SIMPLIFIED_RACE_PAGE) {
      canvas.dataset.visualSwapMode = "proxy";
      canvas.dataset.visualSwapReady = "0";
    }
    return false;
  }

  const profile = HUNYUAN_S_ASSETS.race;
  try {
    const gltf = await sAssetLoader.loadAsync(profile.url);
    raceVisualSwapAsset = { ...profile, gltf };
    canvas.dataset.visualSwapMode = "external-native-clip";
    canvas.dataset.visualSwapReady = "1";
    canvas.dataset.visualSwapMorph = "S";
    canvas.dataset.visualSwapRunner = String(VISUAL_SWAP_RUNNER);
    canvas.dataset.visualSwapAsset = profile.url;
    canvas.dataset.visualSwapClipCount = String(gltf.animations?.length || 0);
    return true;
  } catch (error) {
    console.error("Race visual swap asset failed to load.", error);
    raceVisualSwapAsset = null;
    canvas.dataset.visualSwapMode = "proxy-fallback";
    canvas.dataset.visualSwapReady = "0";
    return false;
  }
}

async function prepareHunyuanSAsset() {
  // The dedicated Motion First gait page is the intentionally simplified
  // visual lane. Keep it independent from the parallel Hunyuan / high-detail
  // S pipeline even though both currently share this runtime module.
  if (SIMPLIFIED_LANE) {
    activeSAssetKey = null;
    activeSAsset = null;
    canvas.dataset.sAsset = "procedural-simplified-lane";
    canvas.dataset.sAssetUrl = "none";
    canvas.dataset.sAssetReady = "0";
    canvas.dataset.sAnimationClips = "0";
    canvas.dataset.sAnimationClipName = "none";
    canvas.dataset.sSimplifiedLane = "1";
    canvas.dataset.sSimplifiedPage = SIMPLIFIED_RACE_PAGE ? "race" : "gait";
    return false;
  }

  activeSAssetKey = chooseHunyuanSAssetKey();
  const profile = HUNYUAN_S_ASSETS[activeSAssetKey];

  try {
    const gltf = await sAssetLoader.loadAsync(profile.url);
    activeSAsset = { ...profile, gltf };
    canvas.dataset.sAsset = profile.id;
    canvas.dataset.sAssetUrl = profile.url;
    canvas.dataset.sAssetReady = "1";
    canvas.dataset.sAnimationClips = String(gltf.animations?.length || 0);
    canvas.dataset.sAnimationClipName = gltf.animations?.[0]?.name || "none";
    return true;
  } catch (error) {
    console.error("Hunyuan S asset failed to load; procedural S fallback only.", error);
    activeSAsset = null;
    canvas.dataset.sAsset = "procedural-fallback";
    canvas.dataset.sAssetReady = "0";
    canvas.dataset.sAnimationClips = "0";
    return false;
  }
}

function prepareHunyuanMaterials(model) {
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = false;
    node.receiveShadow = false;
    node.frustumCulled = false;

    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.filter(Boolean).forEach((material) => {
      if ("roughness" in material) material.roughness = Math.max(material.roughness ?? 0.5, 0.52);
      if ("metalness" in material) material.metalness = Math.min(material.metalness ?? 0.2, 0.24);
      material.side = THREE.DoubleSide;
      material.needsUpdate = true;
    });
  });
}

function fitHunyuanModel(model, targetHeight) {
  // Hunyuan rig metadata identifies the head on native -Z.
  // Motion First races toward +Z, so the correct alignment is a 180° yaw.
  // The previous -90° yaw was why the creature ran sideways across the track.
  model.rotation.y = Math.PI;
  canvas.dataset.sModelYawDegrees = "180";
  model.updateMatrixWorld(true);

  let box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  model.updateMatrixWorld(true);
}

function createRaceVisualSwap(runner) {
  if (
    !raceVisualSwapAsset ||
    !VISUAL_SWAP_ENABLED ||
    runner.morph !== "S" ||
    runner.id !== VISUAL_SWAP_RUNNER
  ) {
    return null;
  }

  const root = new THREE.Group();
  const model = cloneSkeleton(raceVisualSwapAsset.gltf.scene);
  prepareHunyuanMaterials(model);
  fitHunyuanModel(model, raceVisualSwapAsset.targetHeight);
  root.add(model);
  scene.add(root);

  const clips = raceVisualSwapAsset.gltf.animations || [];
  let mixer = null;
  let action = null;
  if (clips.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    action = mixer.clipAction(clips[0]);
    action.reset().play();
    mixer.setTime((runner.id / RUNNER_COUNT) * clips[0].duration);
  }

  canvas.dataset.visualSwapProxySuppressed = "1";
  return {
    root,
    model,
    mixer,
    action,
    clipCount: clips.length
  };
}

function updateRaceVisualSwap(runner, dt) {
  const swap = runner.visualSwap;
  if (!swap) return;

  swap.root.position.set(runner.laneX, 0, runner.distance);
  swap.root.rotation.z = THREE.MathUtils.clamp(
    -(runner.renderLateralVelocity || 0) * 0.012,
    -0.16,
    0.16
  );

  if (swap.mixer && !paused) {
    const speedRatio = THREE.MathUtils.clamp(
      runner.speed / Math.max(runner.cfg.baseSpeed, 1),
      0,
      1.2
    );
    const playback =
      speedRatio < 0.05
        ? 0
        : THREE.MathUtils.clamp(0.42 + speedRatio * 0.66, 0.30, 1.22);
    swap.mixer.timeScale = playback;
    swap.mixer.update(dt);
    canvas.dataset.visualSwapPlaybackRate = playback.toFixed(3);
  }

  canvas.dataset.visualSwapX = runner.laneX.toFixed(3);
  canvas.dataset.visualSwapZ = runner.distance.toFixed(3);
}

function createHunyuanSprintCreature(index) {
  const cfg = MORPHS.S;
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const isSkinned = activeSAsset?.animated;
  const model = isSkinned
    ? cloneSkeleton(activeSAsset.gltf.scene)
    : activeSAsset.gltf.scene.clone(true);

  prepareHunyuanMaterials(model);
  fitHunyuanModel(model, activeSAsset.targetHeight);
  visual.add(model);

  let mixer = null;
  let action = null;
  const clips = activeSAsset.gltf.animations || [];
  if (isSkinned && clips.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    action = mixer.clipAction(clips[0]);
    action.reset();
    if (clips[0].duration > 0) {
      action.time = (index / RUNNER_COUNT) * clips[0].duration;
    }
    action.play();
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.20,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.05, 1.70, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey: "S",
    index,
    externalS: true,
    visual,
    model,
    mixer,
    action,
    clipCount: clips.length,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0,
    kimodoLaunchStartTime: null,
    kimodoBones: {
      neck: model.getObjectByName("neck"),
      head: model.getObjectByName("head"),
      tail: model.getObjectByName("tail")
    },
    strideLength: S_GAIT.minStrideWorld,
    maxStanceSlip: 0
  };

  return root;
}

function updateHunyuanSprintPose(runner, lateralVelocity, dt) {
  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / Math.max(cfg.baseSpeed, 1), 0, 1.2);
  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);

  const baselineAccelLeanTarget = accelError * 1.2;
  if (KIMODO_LAUNCH_REVIEW && ud.kimodoLaunchStartTime === null) {
    ud.kimodoLaunchStartTime = raceTime;
  }
  const kimodoStartTime =
    kimodoLaunchReviewEpoch !== null
      ? kimodoLaunchReviewEpoch
      : ud.kimodoLaunchStartTime;
  const kimodoReviewSeconds =
    KIMODO_LAUNCH_REVIEW && kimodoStartTime !== null
      ? Math.max(0, raceTime - kimodoStartTime)
      : 0;
  const kimodoEnvelope = KIMODO_LAUNCH_REVIEW
    ? sampleKimodoLaunchEnvelope(kimodoReviewSeconds)
    : null;
  const kimodoDrive = KIMODO_LAUNCH_REVIEW
    ? sampleKimodoLaunchDrive(kimodoReviewSeconds)
    : 0;

  // V2 keeps the accepted S root-lean behavior exactly unchanged. Kimodo is
  // now only a timing source for non-contact neck/head/tail follow-through.
  const accelLeanTarget = baselineAccelLeanTarget;

  ud.accelLean = THREE.MathUtils.damp(
    ud.accelLean ?? 0,
    accelLeanTarget,
    8.5,
    dt
  );
  ud.turnLean = THREE.MathUtils.damp(
    ud.turnLean ?? 0,
    THREE.MathUtils.clamp(-lateralVelocity * cfg.laneLean * 0.13, -0.18, 0.18),
    9.0,
    dt
  );

  // Do not stack the old procedural body bob/pitch on top of the baked rig.
  // The v31 integration did that and amplified the already-experimental clip.
  runner.group.rotation.x = -ud.accelLean * 0.03;
  runner.group.rotation.z = ud.turnLean;
  ud.visual.position.y = 0;

  if (ud.mixer && !paused) {
    const playback =
      speedRatio < 0.18
        ? 0.28 + speedRatio * 1.40
        : 0.48 + speedRatio * 0.62;
    ud.mixer.timeScale = THREE.MathUtils.clamp(playback, 0.28, 1.22);
    ud.mixer.update(dt);
    canvas.dataset.sPlaybackRate = ud.mixer.timeScale.toFixed(3);

    if (KIMODO_LAUNCH_REVIEW) {
      const neckPitch = THREE.MathUtils.degToRad(7.0) * kimodoDrive;
      const headCounterPitch = THREE.MathUtils.degToRad(-3.5) * kimodoDrive;
      const tailPitch = THREE.MathUtils.degToRad(-5.0) * kimodoDrive;
      ud.kimodoBones.neck?.rotateX(neckPitch);
      ud.kimodoBones.head?.rotateX(headCounterPitch);
      ud.kimodoBones.tail?.rotateX(tailPitch);
    }
  }

  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "S") {
    canvas.dataset.sRuntime = activeSAsset?.id || "procedural-fallback";
    canvas.dataset.sRuntimeAnimated = ud.mixer ? "1" : "0";
    if (ud.index === 0) {
      canvas.dataset.kimodoLaunchReview = KIMODO_LAUNCH_REVIEW ? "1" : "0";
      canvas.dataset.kimodoLaunchEnvelope =
        kimodoEnvelope === null ? "baseline" : kimodoEnvelope.toFixed(4);
      canvas.dataset.kimodoLaunchSeconds =
        kimodoEnvelope === null ? "baseline" : kimodoReviewSeconds.toFixed(3);
      canvas.dataset.kimodoLaunchDrive =
        kimodoEnvelope === null ? "baseline" : kimodoDrive.toFixed(4);
      canvas.dataset.kimodoNeckPitchDeg =
        kimodoEnvelope === null ? "0.000" : (7.0 * kimodoDrive).toFixed(3);
      canvas.dataset.sAccelLeanTarget = accelLeanTarget.toFixed(4);
      canvas.dataset.sAccelLean = (ud.accelLean ?? 0).toFixed(4);
    }
  }
}

const P_GAIT = {
  baseY: 1.48,
  minStrideWorld: 3.15,
  maxStrideWorld: 4.65,
  stance: 0.31,
  swingLift: 0.38,
  chestBaseZ: 0.54,
  pelvisBaseZ: -0.66,
  chestBaseY: 0.02,
  pelvisBaseY: -0.02
};

const E_GAIT = {
  baseY: 1.55,
  minStrideWorld: 3.55,
  maxStrideWorld: 5.70,
  stance: 0.25,
  swingLift: 0.38,
  chestBaseZ: 0.66,
  pelvisBaseZ: -0.78,
  chestBaseY: 0.02,
  pelvisBaseY: -0.03
};

const A_GAIT = {
  baseY: 1.34,
  minStrideWorld: 3.05,
  maxStrideWorld: 4.85,
  stance: 0.23,
  swingLift: 0.43,
  chestBaseZ: 0.48,
  pelvisBaseZ: -0.60,
  chestBaseY: -0.02,
  pelvisBaseY: -0.07
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x92a7b3);
scene.fog = new THREE.Fog(0x92a7b3, 55, 230);

const renderer = new THREE.WebGLRenderer({
  canvas,
  // In the 18-runner simplified race, frame continuity has priority over edge
  // smoothing. The browser stretches the lower internal resolution back to
  // the full canvas size.
  antialias: !SIMPLIFIED_RACE_PAGE,
  powerPreference: "high-performance"
});
const renderPixelRatio = SIMPLIFIED_RACE_PAGE
  ? 0.75
  : SIMPLIFIED_GAIT_PAGE
    ? Math.min(window.devicePixelRatio || 1, 1.25)
    : Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(renderPixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
canvas.dataset.renderPixelRatio = String(renderPixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = SIMPLIFIED_RACE_PAGE
  ? THREE.NoToneMapping
  : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x31412d, 2.25);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff2dd, 3.0);
sun.position.set(-24, 38, -20);
scene.add(sun);

const clock = new THREE.Clock();
const cameraLook = new THREE.Vector3();
const desiredCamera = new THREE.Vector3();
const desiredLook = new THREE.Vector3();
const tempV = new THREE.Vector3();

const COLORS = [
  0xe65050, 0x3a88e8, 0x56be6e, 0xe2bd43, 0x965ce7, 0x48c7c4,
  0xee7d38, 0xe05ca4, 0x94c54d, 0x6988ef, 0xd7d7d7, 0xc8884d,
  0x5bce9e, 0xb666e6, 0xe3a9a0, 0x71b1de, 0xd4d05a, 0x9b9b9b
];

const MORPHS = {
  S: {
    label: "SPRINT",
    body: [0.78, 0.82, 1.28],
    pelvis: [0.72, 0.76, 1.05],
    head: [0.46, 0.48, 0.72],
    neck: 0.95,
    leg: 1.38,
    legWidth: 0.13,
    tail: 1.75,
    cadence: 1.24,
    stride: 1.16,
    bob: 0.10,
    pitch: 0.11,
    footLift: 0.58,
    contact: 0.82,
    laneLean: 0.10,
    baseSpeed: 22.8,
    accel: 3.0
  },
  P: {
    label: "POWER",
    body: [1.03, 1.05, 1.24],
    pelvis: [1.04, 1.02, 1.05],
    head: [0.62, 0.60, 0.70],
    neck: 0.72,
    leg: 1.12,
    legWidth: 0.19,
    tail: 1.38,
    cadence: 0.92,
    stride: 0.98,
    bob: 0.17,
    pitch: 0.08,
    footLift: 0.42,
    contact: 1.05,
    laneLean: 0.07,
    baseSpeed: 21.8,
    accel: 3.45
  },
  E: {
    label: "ENDURE",
    body: [0.88, 0.88, 1.42],
    pelvis: [0.84, 0.84, 1.13],
    head: [0.52, 0.52, 0.66],
    neck: 0.92,
    leg: 1.27,
    legWidth: 0.15,
    tail: 1.55,
    cadence: 1.00,
    stride: 1.08,
    bob: 0.105,
    pitch: 0.065,
    footLift: 0.46,
    contact: 0.94,
    laneLean: 0.085,
    baseSpeed: 22.15,
    accel: 2.75
  },
  A: {
    label: "AGILITY",
    body: [0.85, 0.82, 1.13],
    pelvis: [0.82, 0.80, 0.98],
    head: [0.48, 0.48, 0.62],
    neck: 0.72,
    leg: 1.18,
    legWidth: 0.145,
    tail: 1.72,
    cadence: 1.14,
    stride: 1.01,
    bob: 0.125,
    pitch: 0.08,
    footLift: 0.54,
    contact: 0.88,
    laneLean: 0.145,
    baseSpeed: 22.25,
    accel: 3.15
  }
};

function mat(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0,
    flatShading: true
  });
}

function makeMesh(geometry, material, parent, position = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

function applySimplifiedRaceWorldMaterials() {
  if (!SIMPLIFIED_RACE_PAGE) return;

  scene.traverse((object) => {
    if (!object.material) return;
    const sourceMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    const converted = sourceMaterials.map((source) => {
      if (!source?.isMeshStandardMaterial) return source;
      return new THREE.MeshBasicMaterial({
        color: source.color?.clone?.() || new THREE.Color(0xffffff),
        transparent: source.transparent,
        opacity: source.opacity,
        side: source.side,
        depthWrite: source.depthWrite,
        depthTest: source.depthTest,
        fog: true
      });
    });

    object.material = Array.isArray(object.material) ? converted : converted[0];
  });

  canvas.dataset.raceRenderProfile = "flat-basic";
  canvas.dataset.raceToneMapping = "none";
}

function addWorld() {
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x4f6844, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, WORLD_END + 500), groundMat);
  ground.rotation.x = -Math.PI / 2;
  // At 1200m+ race positions, a 3cm gap between the long ground and track
  // planes is not enough at low camera angles and the grass wins depth tests.
  // Lower only the simplified-race ground; the track/feet stay at y=0.
  const groundY = SIMPLIFIED_RACE_PAGE ? -0.12 : -0.03;
  ground.position.set(0, groundY, WORLD_END / 2 - 100);
  scene.add(ground);
  if (SIMPLIFIED_RACE_PAGE) {
    canvas.dataset.raceGroundY = groundY.toFixed(2);
  }

  const trackMat = new THREE.MeshStandardMaterial({
    color: RACE_COURSE_PROFILE.trackColor ?? 0x3a4146,
    roughness: 1
  });
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, WORLD_END + 200), trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, WORLD_END / 2 - 50);
  scene.add(track);

  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0xc1a16a, roughness: 1 });
  const shoulderGeo = new THREE.PlaneGeometry(2.2, WORLD_END + 200);
  const shoulders = new THREE.InstancedMesh(shoulderGeo, shoulderMat, 2);
  const flatRotation = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2, 0, 0)
  );
  [-TRACK_WIDTH / 2 - 1.3, TRACK_WIDTH / 2 + 1.3].forEach((x, i) => {
    const shoulderMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0.008, WORLD_END / 2 - 50),
      flatRotation,
      new THREE.Vector3(1, 1, 1)
    );
    shoulders.setMatrixAt(i, shoulderMatrix);
  });
  scene.add(shoulders);

  const lineMat = new THREE.MeshBasicMaterial({
    color: 0xd8dde0,
    transparent: true,
    opacity: 0.62
  });
  const lineGeo = new THREE.PlaneGeometry(0.055, WORLD_END + 180);
  const laneLines = new THREE.InstancedMesh(lineGeo, lineMat, LANE_COUNT - 1);
  for (let lane = 1; lane < LANE_COUNT; lane += 1) {
    const x = -((LANE_COUNT - 1) * LANE_WIDTH) / 2 + lane * LANE_WIDTH - LANE_WIDTH / 2;
    const lineMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0.015, WORLD_END / 2 - 50),
      flatRotation,
      new THREE.Vector3(1, 1, 1)
    );
    laneLines.setMatrixAt(lane - 1, lineMatrix);
  }
  scene.add(laneLines);

  const railGeo = new THREE.BoxGeometry(0.10, 0.62, 4.6);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd7dbd6, roughness: 0.92 });
  const railCount = 2 * 210;
  const rails = new THREE.InstancedMesh(railGeo, railMat, railCount);
  const matrix = new THREE.Matrix4();
  let index = 0;
  for (let i = -10; i < 200; i += 1) {
    const z = i * 9;
    for (const side of [-1, 1]) {
      matrix.makeTranslation(side * (TRACK_WIDTH / 2 + 2.55), 0.48, z);
      rails.setMatrixAt(index++, matrix);
    }
  }
  scene.add(rails);

  const postGeo = new THREE.BoxGeometry(0.13, 1.05, 0.13);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe7e7df, roughness: 1 });
  const posts = new THREE.InstancedMesh(postGeo, postMat, 2 * 180);
  index = 0;
  for (let i = -6; i < 174; i += 1) {
    const z = i * 10.5;
    for (const side of [-1, 1]) {
      matrix.makeTranslation(side * (TRACK_WIDTH / 2 + 2.55), 0.52, z);
      posts.setMatrixAt(index++, matrix);
    }
  }
  scene.add(posts);

  if (SIMPLIFIED_RACE_PAGE) {
    const cueGeo = new THREE.BoxGeometry(0.18, 0.78, 0.72);
    const cueMatA = new THREE.MeshBasicMaterial({ color: 0xf0f2ec });
    const cueMatB = new THREE.MeshBasicMaterial({ color: 0x252b2f });
    const cueCountPerSide = 250;
    const cueA = new THREE.InstancedMesh(cueGeo, cueMatA, cueCountPerSide);
    const cueB = new THREE.InstancedMesh(cueGeo, cueMatB, cueCountPerSide);
    let aIndex = 0;
    let bIndex = 0;
    const cueMatrix = new THREE.Matrix4();

    for (let i = -10; i < 240; i += 1) {
      const z = i * 7.25;
      for (const side of [-1, 1]) {
        cueMatrix.makeTranslation(side * (TRACK_WIDTH / 2 + 3.15), 0.42, z);
        if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
          if (aIndex < cueCountPerSide) cueA.setMatrixAt(aIndex++, cueMatrix);
        } else if (bIndex < cueCountPerSide) {
          cueB.setMatrixAt(bIndex++, cueMatrix);
        }
      }
    }

    cueA.count = aIndex;
    cueB.count = bIndex;
    scene.add(cueA, cueB);
    canvas.dataset.speedCueSpacing = "7.25";

    // A second, very low marker stream sits just outside the racing surface.
    // These pass close to LOW/CHASE cameras and create strong near-field
    // parallax without touching creature motion or adding per-frame JS work.
    const parallaxGeo = new THREE.PlaneGeometry(0.16, 1.28);
    const parallaxMatA = new THREE.MeshBasicMaterial({ color: 0xf4f4ee });
    const parallaxMatB = new THREE.MeshBasicMaterial({ color: 0x343a3e });
    const parallaxCapacity = 420;
    const parallaxA = new THREE.InstancedMesh(parallaxGeo, parallaxMatA, parallaxCapacity);
    const parallaxB = new THREE.InstancedMesh(parallaxGeo, parallaxMatB, parallaxCapacity);
    const parallaxMatrix = new THREE.Matrix4();
    let parallaxAIndex = 0;
    let parallaxBIndex = 0;

    for (let i = -14; i < 376; i += 1) {
      const z = i * 4.8;
      for (const side of [-1, 1]) {
        parallaxMatrix.compose(
          new THREE.Vector3(side * (TRACK_WIDTH / 2 + 1.05), 0.026, z),
          flatRotation,
          new THREE.Vector3(1, 1, 1)
        );
        if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
          if (parallaxAIndex < parallaxCapacity) {
            parallaxA.setMatrixAt(parallaxAIndex++, parallaxMatrix);
          }
        } else if (parallaxBIndex < parallaxCapacity) {
          parallaxB.setMatrixAt(parallaxBIndex++, parallaxMatrix);
        }
      }
    }

    parallaxA.count = parallaxAIndex;
    parallaxB.count = parallaxBIndex;
    scene.add(parallaxA, parallaxB);
    canvas.dataset.speedParallaxSpacing = "4.8";
    canvas.dataset.speedParallaxProfile = "inner-shoulder";
  }

  const treeTrunkGeo = new THREE.CylinderGeometry(0.14, 0.19, 1.4, 5);
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x62513b, roughness: 1 });
  const treeTopGeo = new THREE.ConeGeometry(0.9, 2.1, 7);
  const treeTopMat = new THREE.MeshStandardMaterial({ color: 0x355d3f, roughness: 1 });
  const treeCount = 64;
  const trunks = new THREE.InstancedMesh(treeTrunkGeo, treeTrunkMat, treeCount);
  const tops = new THREE.InstancedMesh(treeTopGeo, treeTopMat, treeCount);
  const m1 = new THREE.Matrix4();
  const m2 = new THREE.Matrix4();
  for (let i = 0; i < treeCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const z = 10 + row * 47 + (i % 5) * 3;
    const x = side * (TRACK_WIDTH / 2 + 7.5 + (i % 3) * 1.7);
    m1.makeTranslation(x, 0.7, z);
    m2.compose(
      new THREE.Vector3(x, 2.1, z),
      new THREE.Quaternion(),
      new THREE.Vector3(1 + (i % 4) * 0.08, 1 + (i % 3) * 0.09, 1 + (i % 4) * 0.08)
    );
    trunks.setMatrixAt(i, m1);
    tops.setMatrixAt(i, m2);
  }
  scene.add(trunks, tops);

  const standMat = new THREE.MeshStandardMaterial({ color: 0x8c969d, roughness: 1 });
  const standGeo = new THREE.BoxGeometry(9, 3.3, 20);
  const standCount = SIMPLIFIED_RACE_PAGE ? 14 : 8;
  const stands = new THREE.InstancedMesh(standGeo, standMat, standCount);
  for (let i = 0; i < standCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const z = SIMPLIFIED_RACE_PAGE
      ? 110 + row * 225
      : 120 + i * 190;
    const nearFinish = SIMPLIFIED_RACE_PAGE && z > 1150;
    const standMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(
        side * (TRACK_WIDTH / 2 + (nearFinish ? 11.8 : 13.8)),
        nearFinish ? 2.15 : 1.65,
        z
      ),
      new THREE.Quaternion(),
      new THREE.Vector3(
        nearFinish ? 1.22 : 0.88,
        nearFinish ? 1.30 : 0.92,
        nearFinish ? 1.28 : 0.86
      )
    );
    stands.setMatrixAt(i, standMatrix);
  }
  scene.add(stands);

  const markerMat = new THREE.MeshBasicMaterial({ color: 0xf2f2ec });
  const hundredMarkerCount = Math.floor(RACE_DISTANCE / 100);
  const distanceLandmarkCount = 6;
  const gateInstanceCount = 6;
  const markerCapacity =
    hundredMarkerCount + distanceLandmarkCount + gateInstanceCount;
  const markerGeo = new THREE.BoxGeometry(0.38, 1.5, 0.12);
  const markers = new THREE.InstancedMesh(markerGeo, markerMat, markerCapacity);
  let markerIndex = 0;

  for (let i = 0; i < hundredMarkerCount; i += 1) {
    const markerMatrix = new THREE.Matrix4().makeTranslation(
      TRACK_WIDTH / 2 + 4.0,
      0.75,
      (i + 1) * 100
    );
    markers.setMatrixAt(markerIndex++, markerMatrix);
  }

  // 400 m landmarks are deliberately larger and mirrored so distance remains
  // readable from SIDE, PACK and CHASE without text or additional draw calls.
  for (const z of [400, 800, 1200]) {
    for (const side of [-1, 1]) {
      const landmarkMatrix = new THREE.Matrix4().compose(
        new THREE.Vector3(side * (TRACK_WIDTH / 2 + 3.0), 1.20, z),
        new THREE.Quaternion(),
        new THREE.Vector3(1.8, 1.6, 3.0)
      );
      markers.setMatrixAt(markerIndex++, landmarkMatrix);
    }
  }

  // START and FINISH use the same instanced box draw as the distance markers.
  // Keep the finish structure open: two side pylons plus a ground stripe.
  // A full overhead crossbar dominated the low FRONT finish composition.
  for (const z of [0, RACE_DISTANCE]) {
    const leftPost = new THREE.Matrix4().compose(
      new THREE.Vector3(-TRACK_WIDTH / 2 - 0.55, 2.05, z),
      new THREE.Quaternion(),
      new THREE.Vector3(1.05, 2.7, 2.6)
    );
    const rightPost = new THREE.Matrix4().compose(
      new THREE.Vector3(TRACK_WIDTH / 2 + 0.55, 2.05, z),
      new THREE.Quaternion(),
      new THREE.Vector3(1.05, 2.7, 2.6)
    );
    const stripe = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.035, z),
      new THREE.Quaternion(),
      new THREE.Vector3((TRACK_WIDTH - 0.8) / 0.38, 0.035, 7.0)
    );
    markers.setMatrixAt(markerIndex++, leftPost);
    markers.setMatrixAt(markerIndex++, rightPost);
    markers.setMatrixAt(markerIndex++, stripe);
  }

  markers.count = markerIndex;
  scene.add(markers);

  if (SIMPLIFIED_RACE_PAGE) {
    canvas.dataset.environmentPass = "1";
    canvas.dataset.environmentProfile = "instanced-three-depth";
    canvas.dataset.finishLineZ = String(RACE_DISTANCE);
    canvas.dataset.distanceLandmarkInterval = "400";
    canvas.dataset.environmentMarkerInstances = String(markerIndex);
    canvas.dataset.environmentStandInstances = String(standCount);
    canvas.dataset.finishStructure = "side-pylons-stripe";
  }
}

function makeLeg(parent, colorMat, legLength, width, x, z, phaseOffset) {
  const hip = new THREE.Group();
  hip.position.set(x, 0.0, z);
  parent.add(hip);

  const upperLen = legLength * 0.52;
  const lowerLen = legLength * 0.48;

  const upper = makeMesh(
    new THREE.CylinderGeometry(width * 0.78, width, upperLen, 5),
    colorMat,
    hip,
    [0, -upperLen / 2, 0]
  );

  const knee = new THREE.Group();
  knee.position.y = -upperLen;
  hip.add(knee);

  makeMesh(
    new THREE.CylinderGeometry(width * 0.58, width * 0.72, lowerLen, 5),
    colorMat,
    knee,
    [0, -lowerLen / 2, 0]
  );

  const foot = makeMesh(
    new THREE.BoxGeometry(width * 1.55, width * 0.65, width * 2.25),
    colorMat,
    knee,
    [0, -lowerLen - width * 0.15, width * 0.46]
  );

  return { hip, knee, foot, phaseOffset, upperLen, lowerLen };
}

function makeTaperedPlate(length, width, height, material, parent, position = [0, 0, 0]) {
  const rearZ = -length / 2;
  const frontZ = length / 2;
  const tipWidth = width * 0.16;
  const tipHeight = height * 0.34;

  const vertices = new Float32Array([
    -width / 2, -height / 2, rearZ,
     width / 2, -height / 2, rearZ,
     width / 2,  height / 2, rearZ,
    -width / 2,  height / 2, rearZ,
    -tipWidth / 2, -tipHeight / 2, frontZ,
     tipWidth / 2, -tipHeight / 2, frontZ,
     tipWidth / 2,  tipHeight / 2, frontZ,
    -tipWidth / 2,  tipHeight / 2, frontZ
  ]);

  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0
  ];

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function makeSprintLimb(parent, upperMat, lowerMat, jointMat, plateMat, side, fore) {
  const hip = new THREE.Group();
  hip.position.set(
    side * (fore ? 0.38 : 0.35),
    fore ? -0.12 : -0.10,
    fore ? 0.26 : -0.25
  );
  parent.add(hip);

  // S uses similarly long fore/hind limbs so full-speed stance targets
  // stay inside the reachable envelope instead of snapping at IK limits.
  const upperLen = 0.82;
  const lowerLen = 0.68;
  const cannonLen = 0.34;

  const upper = makeMesh(
    new THREE.CylinderGeometry(0.085, 0.135, upperLen, 6),
    upperMat,
    hip,
    [0, -upperLen / 2, 0.055]
  );
  upper.rotation.z = side * (fore ? 0.035 : 0.055);

  const knee = new THREE.Group();
  knee.position.set(0, -upperLen, 0.10);
  hip.add(knee);

  makeMesh(
    new THREE.IcosahedronGeometry(fore ? 0.115 : 0.125, 0),
    jointMat,
    knee,
    [0, 0, 0]
  );

  const lower = makeMesh(
    new THREE.CylinderGeometry(0.058, 0.092, lowerLen, 6),
    lowerMat,
    knee,
    [0, -lowerLen / 2, 0.07]
  );
  lower.rotation.z = side * (fore ? -0.025 : 0.025);

  const ankle = new THREE.Group();
  ankle.position.set(0, -lowerLen, 0.13);
  knee.add(ankle);

  makeMesh(
    new THREE.IcosahedronGeometry(0.088, 0),
    jointMat,
    ankle,
    [0, 0, 0]
  );

  const cannon = makeMesh(
    new THREE.CylinderGeometry(0.040, 0.056, cannonLen, 5),
    upperMat,
    ankle,
    [0, -cannonLen / 2, 0.045]
  );
  cannon.rotation.z = side * -0.018;

  const foot = new THREE.Group();
  foot.position.set(0, -cannonLen, 0.09);
  ankle.add(foot);

  const sole = makeMesh(
    new THREE.BoxGeometry(0.17, 0.075, 0.36),
    jointMat,
    foot,
    [0, -0.02, 0.11]
  );
  sole.rotation.x = -0.10;

  [-1, 1].forEach((toeSide) => {
    const toe = makeTaperedPlate(
      0.32,
      0.075,
      0.060,
      plateMat,
      foot,
      [toeSide * 0.052, -0.01, 0.27]
    );
    toe.rotation.x = -0.09;
    toe.rotation.y = toeSide * 0.08;
  });

  return {
    hip,
    knee,
    ankle,
    foot,
    phaseOffset: fore
      ? (side < 0 ? TAU * 0.48 : TAU * 0.60)
      : (side < 0 ? 0 : TAU * 0.11),
    upperLen,
    lowerLen,
    cannonLen,
    side,
    fore
  };
}

function createSprintCreature(color, index) {
  const cfg = MORPHS.S;
  const root = new THREE.Group();
  const bodyMaster = new THREE.Group();
  bodyMaster.position.y = 2.16;
  root.add(bodyMaster);

  const baseColor = new THREE.Color(color);
  const primary = mat(baseColor);
  const secondary = mat(baseColor.clone().multiplyScalar(0.78));
  const joint = mat(baseColor.clone().multiplyScalar(0.48), 0.78);
  const underside = mat(0x252b31, 0.82);
  const plate = new THREE.MeshStandardMaterial({
    color: baseColor.clone().lerp(new THREE.Color(0xc7d7df), 0.28),
    roughness: 0.60,
    metalness: 0.04,
    flatShading: true
  });
  const cue = new THREE.MeshStandardMaterial({
    color: 0x18222b,
    emissive: baseColor.clone().multiplyScalar(0.48),
    emissiveIntensity: 0.9,
    roughness: 0.34,
    metalness: 0.12,
    flatShading: true
  });

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.01, 0.58);
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, -0.05, -0.70);
  bodyMaster.add(pelvisPivot);

  // Longer, shallower body masses create a continuous racing silhouette.
  makeMesh(
    new THREE.IcosahedronGeometry(0.60, 1),
    primary,
    chestPivot,
    [0, 0, 0.02],
    [0.68, 0.56, 1.34]
  );

  makeMesh(
    new THREE.IcosahedronGeometry(0.56, 1),
    secondary,
    pelvisPivot,
    [0, -0.02, -0.01],
    [0.66, 0.54, 1.27]
  );

  const waist = makeMesh(
    new THREE.CylinderGeometry(0.245, 0.29, 0.92, 7),
    secondary,
    bodyMaster,
    [0, -0.06, -0.08]
  );
  waist.rotation.x = Math.PI / 2;

  // Low dark underside is structural separation, not a visible black rod.
  const keel = makeMesh(
    new THREE.BoxGeometry(0.34, 0.12, 1.36),
    underside,
    bodyMaster,
    [0, -0.34, -0.05]
  );
  keel.rotation.x = 0.015;

  // Tapered shoulder armor replaces the v1 rectangular slabs.
  [-1, 1].forEach((side) => {
    const shoulder = makeTaperedPlate(
      0.88,
      0.20,
      0.11,
      plate,
      chestPivot,
      [side * 0.34, 0.19, 0.08]
    );
    shoulder.rotation.y = side * 0.045;
    shoulder.rotation.x = -0.08;

    const flank = makeTaperedPlate(
      0.68,
      0.16,
      0.08,
      secondary,
      pelvisPivot,
      [side * 0.29, 0.14, -0.06]
    );
    flank.rotation.y = side * -0.035;
    flank.rotation.x = 0.06;
  });

  const spinePlate = makeTaperedPlate(
    1.42,
    0.12,
    0.09,
    plate,
    bodyMaster,
    [0, 0.39, -0.10]
  );
  spinePlate.rotation.x = -0.02;

  // The S neck stays low and forward, with less empty visual gap than v1.
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.10, 0.98);
  chestPivot.add(neckPivot);

  // Collar mass closes the chest/neck seam without making the neck vertical.
  makeMesh(
    new THREE.IcosahedronGeometry(0.29, 1),
    primary,
    neckPivot,
    [0, -0.025, -0.05],
    [0.92, 0.74, 1.08]
  );

  const neck = makeMesh(
    new THREE.CylinderGeometry(0.155, 0.245, 0.82, 6),
    primary,
    neckPivot,
    [0, -0.005, 0.39]
  );
  neck.rotation.x = Math.PI / 2 - 0.045;

  const neckKeel = makeTaperedPlate(
    0.78,
    0.16,
    0.07,
    underside,
    neckPivot,
    [0, -0.145, 0.37]
  );
  neckKeel.rotation.x = -0.015;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.045, 0.56);
  neckPivot.add(headPivot);

  // Smaller wedge-like head.
  makeMesh(
    new THREE.IcosahedronGeometry(0.36, 1),
    primary,
    headPivot,
    [0, 0, 0.24],
    [0.58, 0.45, 1.12]
  );

  const muzzle = makeMesh(
    new THREE.ConeGeometry(0.15, 0.46, 5),
    secondary,
    headPivot,
    [0, -0.055, 0.67]
  );
  muzzle.rotation.x = Math.PI / 2;

  // Integrated rearward crest: shorter than v1 and rooted into the skull line.
  const crestRoot = new THREE.Group();
  crestRoot.position.set(0, 0.20, 0.08);
  headPivot.add(crestRoot);

  const crestUpper = makeTaperedPlate(
    1.10,
    0.16,
    0.085,
    plate,
    crestRoot,
    [0, 0.035, -0.43]
  );
  crestUpper.rotation.x = -0.055;
  crestUpper.rotation.z = 0.01;

  const crestLower = makeTaperedPlate(
    0.80,
    0.105,
    0.065,
    underside,
    crestRoot,
    [0, -0.075, -0.29]
  );
  crestLower.rotation.x = 0.015;

  // Small cheek fins make the head read as one designed structure from FRONT.
  [-1, 1].forEach((side) => {
    const cheek = makeTaperedPlate(
      0.40,
      0.085,
      0.055,
      plate,
      headPivot,
      [side * 0.19, -0.03, 0.22]
    );
    cheek.rotation.y = side * 0.18;
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xbdeeff });
  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.SphereGeometry(0.029, 5, 4),
      eyeMat,
      headPivot,
      [side * 0.18, 0.055, 0.50]
    );
  });

  // Slim Cue Band; side modules no longer dominate head width.
  const cueBand = new THREE.Group();
  cueBand.position.set(0, 0.075, 0.24);
  headPivot.add(cueBand);

  const bandTop = makeMesh(
    new THREE.BoxGeometry(0.42, 0.055, 0.13),
    cue,
    cueBand,
    [0, 0.13, 0]
  );
  bandTop.rotation.x = -0.07;

  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.BoxGeometry(0.070, 0.17, 0.15),
      cue,
      cueBand,
      [side * 0.225, 0.015, 0.02]
    );
    makeMesh(
      new THREE.SphereGeometry(0.043, 6, 4),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xffc24a : 0x62ddff }),
      cueBand,
      [side * 0.255, 0.015, 0.07]
    );
  });

  const legs = {
    fl: makeSprintLimb(chestPivot, primary, secondary, joint, plate, -1, true),
    fr: makeSprintLimb(chestPivot, primary, secondary, joint, plate, 1, true),
    hl: makeSprintLimb(pelvisPivot, secondary, primary, joint, plate, -1, false),
    hr: makeSprintLimb(pelvisPivot, secondary, primary, joint, plate, 1, false)
  };

  // Tail stays long enough to read as a balancing organ without dominating LOW.
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.05, -0.70);
  tailBase.rotation.x = -0.14;
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  let tailParent = tailBase;
  const tailLengths = [0.46, 0.40, 0.34];

  tailLengths.forEach((segLen, i) => {
    const jointNode = new THREE.Group();
    if (i > 0) jointNode.position.z = -tailLengths[i - 1];
    tailParent.add(jointNode);

    const seg = makeMesh(
      new THREE.CylinderGeometry(
        Math.max(0.035, 0.080 - i * 0.016),
        Math.max(0.045, 0.105 - i * 0.018),
        segLen,
        5
      ),
      i === 0 ? secondary : primary,
      jointNode,
      [0, 0, -segLen / 2]
    );
    seg.rotation.x = Math.PI / 2;
    tailSegments.push(jointNode);
    tailParent = jointNode;
  });

  const tailBlade = makeTaperedPlate(
    0.30,
    0.12,
    0.075,
    plate,
    tailParent,
    [0, 0, -0.12]
  );
  tailBlade.scale.z = -1;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.20,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.88, 1.48, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey: "S",
    index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    waist,
    keel,
    neckPivot,
    headPivot,
    tailSegments,
    legs,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0,
    neckLag: -0.04,
    headLag: 0,
    tailPitchState: tailSegments.map(() => 0),
    tailYawState: tailSegments.map(() => 0),
    strideLength: S_GAIT.minStrideWorld,
    maxStanceSlip: 0
  };

  return root;
}

function makePowerLimb(parent, upperMat, lowerMat, jointMat, plateMat, side, fore) {
  const hip = new THREE.Group();
  hip.position.set(
    side * (fore ? 0.50 : 0.47),
    fore ? -0.14 : -0.12,
    fore ? 0.28 : -0.27
  );
  parent.add(hip);

  const upperLen = fore ? 0.68 : 0.72;
  const lowerLen = fore ? 0.56 : 0.60;
  const cannonLen = fore ? 0.26 : 0.28;

  const upper = makeMesh(
    new THREE.CylinderGeometry(0.17, 0.235, upperLen, 6),
    upperMat,
    hip,
    [0, -upperLen / 2, 0.05]
  );
  upper.rotation.z = side * (fore ? 0.055 : 0.065);

  const knee = new THREE.Group();
  knee.position.set(0, -upperLen, 0.08);
  hip.add(knee);

  makeMesh(
    new THREE.IcosahedronGeometry(fore ? 0.16 : 0.175, 1),
    jointMat,
    knee
  );

  const lower = makeMesh(
    new THREE.CylinderGeometry(0.11, 0.16, lowerLen, 6),
    lowerMat,
    knee,
    [0, -lowerLen / 2, 0.05]
  );
  lower.rotation.z = side * (fore ? -0.03 : 0.035);

  const ankle = new THREE.Group();
  ankle.position.set(0, -lowerLen, 0.10);
  knee.add(ankle);

  makeMesh(
    new THREE.IcosahedronGeometry(0.115, 1),
    jointMat,
    ankle
  );

  const cannon = makeMesh(
    new THREE.CylinderGeometry(0.080, 0.115, cannonLen, 6),
    upperMat,
    ankle,
    [0, -cannonLen / 2, 0.04]
  );

  const foot = new THREE.Group();
  foot.position.set(0, -cannonLen, 0.08);
  ankle.add(foot);

  const sole = makeMesh(
    new THREE.BoxGeometry(0.28, 0.11, 0.40),
    jointMat,
    foot,
    [0, -0.025, 0.11]
  );
  sole.rotation.x = -0.08;

  [-1, 1].forEach((toeSide) => {
    const toe = makeTaperedPlate(
      0.28,
      0.095,
      0.075,
      plateMat,
      foot,
      [toeSide * 0.07, -0.01, 0.26]
    );
    toe.rotation.x = -0.07;
    toe.rotation.y = toeSide * 0.06;
  });

  return {
    hip,
    knee,
    ankle,
    foot,
    phaseOffset: fore
      ? (side < 0 ? TAU * 0.50 : TAU * 0.61)
      : (side < 0 ? 0 : TAU * 0.10),
    upperLen,
    lowerLen,
    cannonLen,
    side,
    fore
  };
}

function createPowerCreature(color, index) {
  const cfg = MORPHS.P;
  const root = new THREE.Group();
  const bodyMaster = new THREE.Group();
  bodyMaster.position.y = 2.04;
  root.add(bodyMaster);

  const baseColor = new THREE.Color(color);
  const primary = mat(baseColor);
  const secondary = mat(baseColor.clone().multiplyScalar(0.72));
  const joint = mat(baseColor.clone().multiplyScalar(0.43), 0.76);
  const underside = mat(0x24282c, 0.84);
  const plate = new THREE.MeshStandardMaterial({
    color: baseColor.clone().lerp(new THREE.Color(0x9fa8ad), 0.18),
    roughness: 0.64,
    metalness: 0.04,
    flatShading: true
  });
  const cue = new THREE.MeshStandardMaterial({
    color: 0x1a2026,
    emissive: baseColor.clone().multiplyScalar(0.44),
    emissiveIntensity: 0.86,
    roughness: 0.36,
    metalness: 0.12,
    flatShading: true
  });

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.02, 0.54);
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, -0.02, -0.66);
  bodyMaster.add(pelvisPivot);

  // Same species construction as S, but with a deeper chest, larger rear mass,
  // and shorter longitudinal profile.
  makeMesh(
    new THREE.IcosahedronGeometry(0.70, 1),
    primary,
    chestPivot,
    [0, -0.02, 0.02],
    [0.98, 0.86, 1.12]
  );

  makeMesh(
    new THREE.IcosahedronGeometry(0.66, 1),
    secondary,
    pelvisPivot,
    [0, -0.03, -0.03],
    [0.90, 0.76, 1.02]
  );

  const waist = makeMesh(
    new THREE.CylinderGeometry(0.34, 0.40, 0.78, 7),
    secondary,
    bodyMaster,
    [0, -0.10, -0.07]
  );
  waist.rotation.x = Math.PI / 2;

  const keel = makeMesh(
    new THREE.BoxGeometry(0.50, 0.16, 1.26),
    underside,
    bodyMaster,
    [0, -0.47, -0.03]
  );

  [-1, 1].forEach((side) => {
    const shoulder = makeTaperedPlate(
      0.72,
      0.29,
      0.15,
      plate,
      chestPivot,
      [side * 0.48, 0.18, 0.05]
    );
    shoulder.rotation.y = side * 0.035;
    shoulder.rotation.x = -0.04;

    const flank = makeTaperedPlate(
      0.58,
      0.24,
      0.11,
      secondary,
      pelvisPivot,
      [side * 0.43, 0.13, -0.05]
    );
    flank.rotation.y = side * -0.03;
  });

  const spinePlate = makeTaperedPlate(
    1.16,
    0.18,
    0.12,
    plate,
    bodyMaster,
    [0, 0.54, -0.06]
  );
  spinePlate.rotation.x = -0.015;

  // P retains the same low forward species neck, but it is shorter and thicker.
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.12, 0.91);
  chestPivot.add(neckPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.34, 1),
    primary,
    neckPivot,
    [0, -0.04, -0.05],
    [1.02, 0.84, 1.02]
  );

  const neck = makeMesh(
    new THREE.CylinderGeometry(0.21, 0.32, 0.58, 7),
    primary,
    neckPivot,
    [0, 0.00, 0.27]
  );
  neck.rotation.x = Math.PI / 2 - 0.03;

  const neckKeel = makeTaperedPlate(
    0.54,
    0.23,
    0.09,
    underside,
    neckPivot,
    [0, -0.18, 0.25]
  );

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.040, 0.42);
  neckPivot.add(headPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.39, 1),
    primary,
    headPivot,
    [0, 0, 0.22],
    [0.80, 0.66, 0.82]
  );

  const muzzle = makeMesh(
    new THREE.ConeGeometry(0.20, 0.28, 5),
    secondary,
    headPivot,
    [0, -0.06, 0.50]
  );
  muzzle.rotation.x = Math.PI / 2;

  // P crest is broad / compact rather than the long S blade.
  const crestRoot = new THREE.Group();
  crestRoot.position.set(0, 0.23, 0.05);
  headPivot.add(crestRoot);

  const crestUpper = makeTaperedPlate(
    0.62,
    0.30,
    0.15,
    plate,
    crestRoot,
    [0, 0.03, -0.23]
  );
  crestUpper.rotation.x = -0.035;

  const crestLower = makeTaperedPlate(
    0.44,
    0.20,
    0.10,
    underside,
    crestRoot,
    [0, -0.09, -0.18]
  );

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.SphereGeometry(0.032, 5, 4),
      eyeMat,
      headPivot,
      [side * 0.22, 0.055, 0.45]
    );
  });

  const cueBand = new THREE.Group();
  cueBand.position.set(0, 0.075, 0.22);
  headPivot.add(cueBand);

  const bandTop = makeMesh(
    new THREE.BoxGeometry(0.50, 0.065, 0.14),
    cue,
    cueBand,
    [0, 0.15, 0]
  );
  bandTop.rotation.x = -0.06;

  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.BoxGeometry(0.085, 0.19, 0.17),
      cue,
      cueBand,
      [side * 0.265, 0.015, 0.02]
    );
    makeMesh(
      new THREE.SphereGeometry(0.045, 6, 4),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xffa63d : 0x6ee7ff }),
      cueBand,
      [side * 0.30, 0.015, 0.07]
    );
  });

  const legs = {
    fl: makePowerLimb(chestPivot, primary, secondary, joint, plate, -1, true),
    fr: makePowerLimb(chestPivot, primary, secondary, joint, plate, 1, true),
    hl: makePowerLimb(pelvisPivot, secondary, primary, joint, plate, -1, false),
    hr: makePowerLimb(pelvisPivot, secondary, primary, joint, plate, 1, false)
  };

  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.00, -0.65);
  tailBase.rotation.x = -0.28;
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  let tailParent = tailBase;
  const tailLengths = [0.32, 0.28, 0.23];

  tailLengths.forEach((segLen, i) => {
    const jointNode = new THREE.Group();
    if (i > 0) jointNode.position.z = -tailLengths[i - 1];
    tailParent.add(jointNode);

    const seg = makeMesh(
      new THREE.CylinderGeometry(
        Math.max(0.055, 0.105 - i * 0.018),
        Math.max(0.070, 0.135 - i * 0.020),
        segLen,
        6
      ),
      i === 0 ? secondary : primary,
      jointNode,
      [0, 0, -segLen / 2]
    );
    seg.rotation.x = Math.PI / 2;
    tailSegments.push(jointNode);
    tailParent = jointNode;
  });

  makeTaperedPlate(
    0.22,
    0.16,
    0.10,
    plate,
    tailParent,
    [0, 0, -0.09]
  ).scale.z = -1;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.18, 1.45, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey: "P",
    index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    waist,
    keel,
    neckPivot,
    headPivot,
    crestRoot,
    tailSegments,
    legs,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0,
    neckLag: -0.026,
    headLag: 0,
    tailPitchState: tailSegments.map(() => 0),
    tailYawState: tailSegments.map(() => 0),
    strideLength: P_GAIT.minStrideWorld,
    maxStanceSlip: 0
  };

  return root;
}

function makeEndureLimb(parent, upperMat, lowerMat, jointMat, plateMat, side, fore) {
  const hip = new THREE.Group();
  hip.position.set(
    side * (fore ? 0.36 : 0.34),
    fore ? -0.10 : -0.09,
    fore ? 0.30 : -0.28
  );
  parent.add(hip);

  const upperLen = fore ? 0.76 : 0.79;
  const lowerLen = fore ? 0.62 : 0.65;
  const cannonLen = fore ? 0.31 : 0.33;

  const upper = makeMesh(
    new THREE.CylinderGeometry(0.076, 0.114, upperLen, 6),
    upperMat,
    hip,
    [0, -upperLen / 2, 0.05]
  );
  upper.rotation.z = side * (fore ? 0.025 : 0.040);

  const knee = new THREE.Group();
  knee.position.set(0, -upperLen, 0.09);
  hip.add(knee);

  makeMesh(
    new THREE.IcosahedronGeometry(fore ? 0.095 : 0.105, 0),
    jointMat,
    knee
  );

  const lower = makeMesh(
    new THREE.CylinderGeometry(0.052, 0.082, lowerLen, 6),
    lowerMat,
    knee,
    [0, -lowerLen / 2, 0.06]
  );
  lower.rotation.z = side * (fore ? -0.018 : 0.020);

  const ankle = new THREE.Group();
  ankle.position.set(0, -lowerLen, 0.12);
  knee.add(ankle);

  makeMesh(
    new THREE.IcosahedronGeometry(0.074, 0),
    jointMat,
    ankle
  );

  makeMesh(
    new THREE.CylinderGeometry(0.033, 0.046, cannonLen, 5),
    upperMat,
    ankle,
    [0, -cannonLen / 2, 0.045]
  );

  const foot = new THREE.Group();
  foot.position.set(0, -cannonLen, 0.085);
  ankle.add(foot);

  const sole = makeMesh(
    new THREE.BoxGeometry(0.15, 0.065, 0.34),
    jointMat,
    foot,
    [0, -0.02, 0.10]
  );
  sole.rotation.x = -0.09;

  [-1, 1].forEach((toeSide) => {
    const toe = makeTaperedPlate(
      0.30,
      0.065,
      0.050,
      plateMat,
      foot,
      [toeSide * 0.045, -0.008, 0.25]
    );
    toe.rotation.x = -0.08;
    toe.rotation.y = toeSide * 0.065;
  });

  return {
    hip,
    knee,
    ankle,
    foot,
    phaseOffset: fore
      ? (side < 0 ? TAU * 0.49 : TAU * 0.59)
      : (side < 0 ? 0 : TAU * 0.09),
    upperLen,
    lowerLen,
    cannonLen,
    side,
    fore
  };
}

function createEndureCreature(color, index) {
  const cfg = MORPHS.E;
  const root = new THREE.Group();
  const bodyMaster = new THREE.Group();
  bodyMaster.position.y = 1.68;
  root.add(bodyMaster);

  const baseColor = new THREE.Color(color);
  const primary = mat(baseColor);
  const secondary = mat(baseColor.clone().multiplyScalar(0.82));
  const joint = mat(baseColor.clone().multiplyScalar(0.52), 0.80);
  const underside = mat(0x2a2f32, 0.86);
  const plate = new THREE.MeshStandardMaterial({
    color: baseColor.clone().lerp(new THREE.Color(0xcfd8da), 0.34),
    roughness: 0.62,
    metalness: 0.03,
    flatShading: true
  });
  const cue = new THREE.MeshStandardMaterial({
    color: 0x1a2227,
    emissive: baseColor.clone().multiplyScalar(0.42),
    emissiveIntensity: 0.82,
    roughness: 0.36,
    metalness: 0.10,
    flatShading: true
  });

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.02, 0.66);
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, -0.03, -0.78);
  bodyMaster.add(pelvisPivot);

  // E is the long-distance form: long shallow masses, narrow width, stable back line.
  makeMesh(
    new THREE.IcosahedronGeometry(0.57, 1),
    primary,
    chestPivot,
    [0, 0, 0.02],
    [0.72, 0.58, 1.34]
  );

  makeMesh(
    new THREE.IcosahedronGeometry(0.53, 1),
    secondary,
    pelvisPivot,
    [0, -0.01, -0.02],
    [0.68, 0.54, 1.24]
  );

  const waist = makeMesh(
    new THREE.CylinderGeometry(0.235, 0.27, 0.98, 7),
    secondary,
    bodyMaster,
    [0, -0.055, -0.10]
  );
  waist.rotation.x = Math.PI / 2;

  const keel = makeMesh(
    new THREE.BoxGeometry(0.32, 0.11, 1.44),
    underside,
    bodyMaster,
    [0, -0.31, -0.06]
  );

  [-1, 1].forEach((side) => {
    const shoulder = makeTaperedPlate(
      0.94,
      0.15,
      0.085,
      plate,
      chestPivot,
      [side * 0.31, 0.17, 0.09]
    );
    shoulder.rotation.y = side * 0.035;
    shoulder.rotation.x = -0.05;

    const flank = makeTaperedPlate(
      0.82,
      0.12,
      0.065,
      secondary,
      pelvisPivot,
      [side * 0.27, 0.12, -0.04]
    );
    flank.rotation.y = side * -0.025;
    flank.rotation.x = 0.03;
  });

  const spinePlate = makeTaperedPlate(
    1.48,
    0.10,
    0.074,
    plate,
    bodyMaster,
    [0, 0.34, -0.12]
  );
  spinePlate.rotation.x = -0.012;

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.08, 1.10);
  chestPivot.add(neckPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.265, 1),
    primary,
    neckPivot,
    [0, -0.02, -0.06],
    [0.86, 0.68, 1.10]
  );

  const neck = makeMesh(
    new THREE.CylinderGeometry(0.135, 0.205, 0.88, 6),
    primary,
    neckPivot,
    [0, 0.00, 0.42]
  );
  neck.rotation.x = Math.PI / 2 - 0.035;

  const neckKeel = makeTaperedPlate(
    0.82,
    0.13,
    0.060,
    underside,
    neckPivot,
    [0, -0.125, 0.39]
  );
  neckKeel.rotation.x = -0.010;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.035, 0.62);
  neckPivot.add(headPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.33, 1),
    primary,
    headPivot,
    [0, 0, 0.25],
    [0.60, 0.47, 1.08]
  );

  const muzzle = makeMesh(
    new THREE.ConeGeometry(0.145, 0.43, 5),
    secondary,
    headPivot,
    [0, -0.045, 0.66]
  );
  muzzle.rotation.x = Math.PI / 2;

  // E crest is long but thinner and calmer than S: endurance, not sprint aggression.
  const crestRoot = new THREE.Group();
  crestRoot.position.set(0, 0.18, 0.10);
  headPivot.add(crestRoot);

  const crestUpper = makeTaperedPlate(
    0.92,
    0.115,
    0.065,
    plate,
    crestRoot,
    [0, 0.03, -0.35]
  );
  crestUpper.rotation.x = -0.035;

  const crestLower = makeTaperedPlate(
    0.76,
    0.075,
    0.045,
    underside,
    crestRoot,
    [0, -0.060, -0.29]
  );

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd7f4ff });
  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.SphereGeometry(0.026, 5, 4),
      eyeMat,
      headPivot,
      [side * 0.16, 0.050, 0.53]
    );
  });

  const cueBand = new THREE.Group();
  cueBand.position.set(0, 0.068, 0.24);
  headPivot.add(cueBand);

  const bandTop = makeMesh(
    new THREE.BoxGeometry(0.38, 0.050, 0.12),
    cue,
    cueBand,
    [0, 0.115, 0]
  );
  bandTop.rotation.x = -0.065;

  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.BoxGeometry(0.060, 0.145, 0.14),
      cue,
      cueBand,
      [side * 0.205, 0.012, 0.018]
    );
    makeMesh(
      new THREE.SphereGeometry(0.038, 6, 4),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xffd36b : 0x77e7ff }),
      cueBand,
      [side * 0.232, 0.012, 0.064]
    );
  });

  const legs = {
    fl: makeEndureLimb(chestPivot, primary, secondary, joint, plate, -1, true),
    fr: makeEndureLimb(chestPivot, primary, secondary, joint, plate, 1, true),
    hl: makeEndureLimb(pelvisPivot, secondary, primary, joint, plate, -1, false),
    hr: makeEndureLimb(pelvisPivot, secondary, primary, joint, plate, 1, false)
  };

  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.015, -0.73);
  tailBase.rotation.x = -0.26;
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  let tailParent = tailBase;
  const tailLengths = [0.34, 0.30, 0.25];

  tailLengths.forEach((segLen, i) => {
    const jointNode = new THREE.Group();
    if (i > 0) jointNode.position.z = -tailLengths[i - 1];
    tailParent.add(jointNode);

    const seg = makeMesh(
      new THREE.CylinderGeometry(
        Math.max(0.032, 0.068 - i * 0.014),
        Math.max(0.040, 0.090 - i * 0.015),
        segLen,
        5
      ),
      i === 0 ? secondary : primary,
      jointNode,
      [0, 0, -segLen / 2]
    );
    seg.rotation.x = Math.PI / 2;
    tailSegments.push(jointNode);
    tailParent = jointNode;
  });

  makeTaperedPlate(
    0.25,
    0.095,
    0.060,
    plate,
    tailParent,
    [0, 0, -0.10]
  ).scale.z = -1;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.18,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.82, 1.65, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey: "E",
    index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    waist,
    keel,
    neckPivot,
    headPivot,
    crestRoot,
    tailSegments,
    legs,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0,
    neckLag: -0.026,
    headLag: 0,
    tailPitchState: tailSegments.map(() => 0),
    tailYawState: tailSegments.map(() => 0),
    strideLength: E_GAIT.minStrideWorld,
    maxStanceSlip: 0,
    minBodyY: E_GAIT.baseY,
    maxBodyY: E_GAIT.baseY
  };

  return root;
}

function makeAgilityLimb(parent, upperMat, lowerMat, jointMat, plateMat, side, fore) {
  const hip = new THREE.Group();
  hip.position.set(
    side * (fore ? 0.39 : 0.37),
    fore ? -0.13 : -0.11,
    fore ? 0.24 : -0.23
  );
  parent.add(hip);

  const upperLen = fore ? 0.66 : 0.69;
  const lowerLen = fore ? 0.56 : 0.59;
  const cannonLen = fore ? 0.26 : 0.28;

  const upper = makeMesh(
    new THREE.CylinderGeometry(0.085, 0.125, upperLen, 6),
    upperMat,
    hip,
    [0, -upperLen / 2, 0.045]
  );
  upper.rotation.z = side * (fore ? 0.05 : 0.065);

  const knee = new THREE.Group();
  knee.position.set(0, -upperLen, 0.085);
  hip.add(knee);

  makeMesh(
    new THREE.IcosahedronGeometry(fore ? 0.105 : 0.115, 0),
    jointMat,
    knee
  );

  const lower = makeMesh(
    new THREE.CylinderGeometry(0.055, 0.085, lowerLen, 6),
    lowerMat,
    knee,
    [0, -lowerLen / 2, 0.055]
  );
  lower.rotation.z = side * (fore ? -0.035 : 0.040);

  const ankle = new THREE.Group();
  ankle.position.set(0, -lowerLen, 0.105);
  knee.add(ankle);

  makeMesh(
    new THREE.IcosahedronGeometry(0.082, 0),
    jointMat,
    ankle
  );

  makeMesh(
    new THREE.CylinderGeometry(0.040, 0.055, cannonLen, 5),
    upperMat,
    ankle,
    [0, -cannonLen / 2, 0.040]
  );

  const foot = new THREE.Group();
  foot.position.set(0, -cannonLen, 0.078);
  ankle.add(foot);

  const sole = makeMesh(
    new THREE.BoxGeometry(0.20, 0.070, 0.31),
    jointMat,
    foot,
    [0, -0.018, 0.09]
  );
  sole.rotation.x = -0.08;

  [-1, 1].forEach((toeSide) => {
    const toe = makeTaperedPlate(
      0.27,
      0.080,
      0.055,
      plateMat,
      foot,
      [toeSide * 0.058, -0.006, 0.23]
    );
    toe.rotation.x = -0.075;
    toe.rotation.y = toeSide * 0.11;
  });

  return {
    hip,
    knee,
    ankle,
    foot,
    phaseOffset: fore
      ? (side < 0 ? TAU * 0.48 : TAU * 0.57)
      : (side < 0 ? 0 : TAU * 0.07),
    upperLen,
    lowerLen,
    cannonLen,
    side,
    fore
  };
}

function createAgilityCreature(color, index) {
  const cfg = MORPHS.A;
  const root = new THREE.Group();
  const bodyMaster = new THREE.Group();
  bodyMaster.position.y = A_GAIT.baseY;
  root.add(bodyMaster);

  const baseColor = new THREE.Color(color);
  const primary = mat(baseColor);
  const secondary = mat(baseColor.clone().multiplyScalar(0.76));
  const joint = mat(baseColor.clone().multiplyScalar(0.48), 0.78);
  const underside = mat(0x242a2f, 0.84);
  const plate = new THREE.MeshStandardMaterial({
    color: baseColor.clone().lerp(new THREE.Color(0xb7d7df), 0.22),
    roughness: 0.58,
    metalness: 0.05,
    flatShading: true
  });
  const cue = new THREE.MeshStandardMaterial({
    color: 0x172129,
    emissive: baseColor.clone().multiplyScalar(0.50),
    emissiveIntensity: 0.92,
    roughness: 0.34,
    metalness: 0.12,
    flatShading: true
  });

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, A_GAIT.chestBaseY, A_GAIT.chestBaseZ);
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, A_GAIT.pelvisBaseY, A_GAIT.pelvisBaseZ);
  bodyMaster.add(pelvisPivot);

  // Compact, low body with a visible flexible bridge. A should look ready to
  // bank and change direction rather than simply being a smaller S.
  makeMesh(
    new THREE.IcosahedronGeometry(0.56, 1),
    primary,
    chestPivot,
    [0, -0.01, 0.02],
    [0.76, 0.58, 1.02]
  );

  makeMesh(
    new THREE.IcosahedronGeometry(0.54, 1),
    secondary,
    pelvisPivot,
    [0, -0.02, -0.02],
    [0.78, 0.56, 0.98]
  );

  const waist = makeMesh(
    new THREE.CylinderGeometry(0.225, 0.255, 0.78, 7),
    secondary,
    bodyMaster,
    [0, -0.10, -0.04]
  );
  waist.rotation.x = Math.PI / 2;

  const keel = makeMesh(
    new THREE.BoxGeometry(0.34, 0.105, 1.06),
    underside,
    bodyMaster,
    [0, -0.35, -0.03]
  );

  [-1, 1].forEach((side) => {
    const shoulder = makeTaperedPlate(
      0.70,
      0.18,
      0.10,
      plate,
      chestPivot,
      [side * 0.34, 0.13, 0.06]
    );
    shoulder.rotation.y = side * 0.065;
    shoulder.rotation.x = -0.08;

    const flank = makeTaperedPlate(
      0.64,
      0.16,
      0.085,
      secondary,
      pelvisPivot,
      [side * 0.31, 0.10, -0.04]
    );
    flank.rotation.y = side * -0.05;
    flank.rotation.x = 0.06;
  });

  const spinePlate = makeTaperedPlate(
    1.08,
    0.105,
    0.075,
    plate,
    bodyMaster,
    [0, 0.30, -0.06]
  );
  spinePlate.rotation.x = -0.035;

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.02, 0.88);
  chestPivot.add(neckPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.255, 1),
    primary,
    neckPivot,
    [0, -0.03, -0.05],
    [0.92, 0.72, 1.00]
  );

  const neck = makeMesh(
    new THREE.CylinderGeometry(0.145, 0.215, 0.58, 6),
    primary,
    neckPivot,
    [0, -0.01, 0.28]
  );
  neck.rotation.x = Math.PI / 2 + 0.01;

  const neckKeel = makeTaperedPlate(
    0.54,
    0.14,
    0.065,
    underside,
    neckPivot,
    [0, -0.135, 0.25]
  );

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.02, 0.46);
  neckPivot.add(headPivot);

  makeMesh(
    new THREE.IcosahedronGeometry(0.32, 1),
    primary,
    headPivot,
    [0, -0.01, 0.21],
    [0.62, 0.50, 0.94]
  );

  const muzzle = makeMesh(
    new THREE.ConeGeometry(0.145, 0.34, 5),
    secondary,
    headPivot,
    [0, -0.055, 0.51]
  );
  muzzle.rotation.x = Math.PI / 2;

  // A crest stays low and rear-swept to keep the crouched silhouette intact.
  const crestRoot = new THREE.Group();
  crestRoot.position.set(0, 0.16, 0.05);
  headPivot.add(crestRoot);

  const crestUpper = makeTaperedPlate(
    0.72,
    0.13,
    0.070,
    plate,
    crestRoot,
    [0, 0.015, -0.28]
  );
  crestUpper.rotation.x = -0.10;

  const crestLower = makeTaperedPlate(
    0.48,
    0.085,
    0.050,
    underside,
    crestRoot,
    [0, -0.065, -0.17]
  );
  crestLower.rotation.x = -0.04;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xbef7ff });
  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.SphereGeometry(0.028, 5, 4),
      eyeMat,
      headPivot,
      [side * 0.17, 0.04, 0.42]
    );
  });

  const cueBand = new THREE.Group();
  cueBand.position.set(0, 0.055, 0.20);
  headPivot.add(cueBand);

  makeMesh(
    new THREE.BoxGeometry(0.40, 0.052, 0.12),
    cue,
    cueBand,
    [0, 0.115, 0]
  );

  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.BoxGeometry(0.062, 0.15, 0.14),
      cue,
      cueBand,
      [side * 0.215, 0.005, 0.018]
    );
    makeMesh(
      new THREE.SphereGeometry(0.039, 6, 4),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xffcf62 : 0x6eeaff }),
      cueBand,
      [side * 0.242, 0.005, 0.060]
    );
  });

  const legs = {
    fl: makeAgilityLimb(chestPivot, primary, secondary, joint, plate, -1, true),
    fr: makeAgilityLimb(chestPivot, primary, secondary, joint, plate, 1, true),
    hl: makeAgilityLimb(pelvisPivot, secondary, primary, joint, plate, -1, false),
    hr: makeAgilityLimb(pelvisPivot, secondary, primary, joint, plate, 1, false)
  };

  const tailBase = new THREE.Group();
  tailBase.position.set(0, -0.01, -0.62);
  tailBase.rotation.x = -0.30;
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  let tailParent = tailBase;
  const tailLengths = [0.31, 0.28, 0.24];

  tailLengths.forEach((segLen, i) => {
    const jointNode = new THREE.Group();
    if (i > 0) jointNode.position.z = -tailLengths[i - 1];
    tailParent.add(jointNode);

    const seg = makeMesh(
      new THREE.CylinderGeometry(
        Math.max(0.032, 0.070 - i * 0.014),
        Math.max(0.042, 0.092 - i * 0.016),
        segLen,
        5
      ),
      i === 0 ? secondary : primary,
      jointNode,
      [0, 0, -segLen / 2]
    );
    seg.rotation.x = Math.PI / 2;
    tailSegments.push(jointNode);
    tailParent = jointNode;
  });

  // Small bifurcated terminal plates make the A tail read as a balance surface.
  [-1, 1].forEach((side) => {
    const blade = makeTaperedPlate(
      0.24,
      0.070,
      0.050,
      plate,
      tailParent,
      [side * 0.045, 0, -0.09]
    );
    blade.rotation.y = side * 0.18;
    blade.scale.z = -1;
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.20,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.02, 1.32, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey: "A",
    index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    waist,
    keel,
    neckPivot,
    headPivot,
    crestRoot,
    tailSegments,
    legs,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0,
    neckLag: -0.02,
    headLag: 0,
    tailPitchState: tailSegments.map(() => 0),
    tailYawState: tailSegments.map(() => 0),
    strideLength: A_GAIT.minStrideWorld,
    maxStanceSlip: 0,
    maxBank: 0,
    maxFlex: 0
  };

  return root;
}

function createCreature(morphKey, color, index) {
  if (morphKey === "S") {
    return activeSAsset
      ? createHunyuanSprintCreature(index)
      : createSprintCreature(color, index);
  }
  if (morphKey === "P") {
    return createPowerCreature(color, index);
  }
  if (morphKey === "E") {
    return createEndureCreature(color, index);
  }
  if (morphKey === "A") {
    return createAgilityCreature(color, index);
  }

  const cfg = MORPHS[morphKey];
  const root = new THREE.Group();
  const bodyMaster = new THREE.Group();
  bodyMaster.position.y = 2.05 + (cfg.leg - 1.15) * 0.48;
  root.add(bodyMaster);

  const primary = mat(color);
  const darker = mat(new THREE.Color(color).multiplyScalar(0.72));
  const accent = new THREE.MeshStandardMaterial({
    color: 0x161a1d,
    emissive: new THREE.Color(color).multiplyScalar(0.42),
    emissiveIntensity: 0.8,
    roughness: 0.45,
    flatShading: true
  });

  const chestPivot = new THREE.Group();
  chestPivot.position.z = 0.47;
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.z = -0.54;
  bodyMaster.add(pelvisPivot);

  makeMesh(
    new THREE.SphereGeometry(0.68, 8, 6),
    primary,
    chestPivot,
    [0, 0, 0],
    cfg.body
  );

  makeMesh(
    new THREE.SphereGeometry(0.62, 8, 6),
    darker,
    pelvisPivot,
    [0, -0.02, 0],
    cfg.pelvis
  );

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.30, 1.09);
  chestPivot.add(neckPivot);

  const neck = makeMesh(
    new THREE.CylinderGeometry(0.26, 0.34, cfg.neck, 6),
    primary,
    neckPivot,
    [0, cfg.neck * 0.28, cfg.neck * 0.28]
  );
  neck.rotation.x = Math.PI * 0.31;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, cfg.neck * 0.57, cfg.neck * 0.60);
  neckPivot.add(headPivot);

  makeMesh(
    new THREE.SphereGeometry(0.50, 7, 5),
    primary,
    headPivot,
    [0, 0, 0.23],
    cfg.head
  );

  const muzzle = makeMesh(
    new THREE.ConeGeometry(0.25, 0.58, 6),
    darker,
    headPivot,
    [0, -0.03, 0.72]
  );
  muzzle.rotation.x = Math.PI / 2;

  const crest = makeMesh(
    new THREE.ConeGeometry(morphKey === "P" ? 0.22 : 0.15, morphKey === "P" ? 0.48 : 0.72, 5),
    darker,
    headPivot,
    [0, 0.42, 0.02]
  );
  crest.rotation.x = morphKey === "A" ? -0.72 : -0.48;

  const cueBand = makeMesh(
    new THREE.TorusGeometry(0.38, 0.065, 5, 16, Math.PI * 1.45),
    accent,
    headPivot,
    [0, 0.10, 0.26]
  );
  cueBand.rotation.set(Math.PI / 2, 0, Math.PI * 0.75);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xeef7ff });
  [-1, 1].forEach((side) => {
    makeMesh(
      new THREE.SphereGeometry(0.038, 5, 4),
      eyeMat,
      headPivot,
      [side * 0.22 * cfg.head[0], 0.08, 0.64]
    );
  });

  const frontX = 0.43 * cfg.body[0];
  const rearX = 0.40 * cfg.pelvis[0];
  const legs = {
    fl: makeLeg(chestPivot, primary, cfg.leg, cfg.legWidth, -frontX, -0.10, 0.00),
    fr: makeLeg(chestPivot, primary, cfg.leg, cfg.legWidth, frontX, -0.10, Math.PI * 0.42),
    hl: makeLeg(pelvisPivot, darker, cfg.leg * 1.03, cfg.legWidth * 1.05, -rearX, -0.02, Math.PI * 1.03),
    hr: makeLeg(pelvisPivot, darker, cfg.leg * 1.03, cfg.legWidth * 1.05, rearX, -0.02, Math.PI * 1.42)
  };

  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.15, -1.08 * cfg.pelvis[2]);
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  let tailParent = tailBase;
  for (let i = 0; i < 3; i += 1) {
    const segLen = cfg.tail / 3;
    const joint = new THREE.Group();
    if (i > 0) joint.position.z = -segLen;
    tailParent.add(joint);
    const seg = makeMesh(
      new THREE.CylinderGeometry(
        Math.max(0.045, 0.12 - i * 0.026),
        Math.max(0.06, 0.16 - i * 0.030),
        segLen,
        5
      ),
      darker,
      joint,
      [0, 0, -segLen / 2]
    );
    seg.rotation.x = Math.PI / 2;
    tailSegments.push(joint);
    tailParent = joint;
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(morphKey === "P" ? 1.45 : 1.15, morphKey === "S" ? 1.6 : 1.35, 1);
  shadow.position.y = 0.025;
  root.add(shadow);

  root.userData = {
    cfg,
    morphKey,
    index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    neckPivot,
    headPivot,
    tailSegments,
    legs,
    phase: index * 0.61,
    turnLean: 0,
    accelLean: 0
  };

  return root;
}

function seeded(i, salt = 1) {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function applySimplifiedRaceVariation(creature, morph, index) {
  const ud = creature.userData;
  const width = THREE.MathUtils.lerp(0.975, 1.025, seeded(index, 71));
  const length = THREE.MathUtils.lerp(0.975, 1.025, seeded(index, 72));
  creature.scale.x = width;
  creature.scale.z = length;

  if (ud.headPivot) {
    const headScale = THREE.MathUtils.lerp(0.955, 1.045, seeded(index, 73));
    ud.headPivot.scale.setScalar(headScale);
  }

  if (ud.crestRoot) {
    const crestLength = THREE.MathUtils.lerp(0.92, 1.08, seeded(index, 74));
    const crestWidth = THREE.MathUtils.lerp(0.94, 1.06, seeded(index, 75));
    ud.crestRoot.scale.x = crestWidth;
    ud.crestRoot.scale.z = crestLength;
  }

  if (ud.tailSegments?.length) {
    const tailScale = THREE.MathUtils.lerp(0.92, 1.08, seeded(index, 76));
    ud.tailSegments[0].scale.z = tailScale;
  }

  ud.individualVariation = {
    width,
    length,
    head: ud.headPivot?.scale.x || 1,
    crest: ud.crestRoot?.scale.z || 1,
    tail: ud.tailSegments?.[0]?.scale.z || 1
  };

  // Variation is intentionally narrow. Morph identity must remain stronger
  // than individual variation at racing distance.
  if (SIMPLIFIED_RACE_PAGE && index === 0) {
    canvas.dataset.variationActive = "1";
  }
}

function laneToX(lane) {
  return (lane - (LANE_COUNT - 1) / 2) * LANE_WIDTH;
}

function startSlotOffset(index) {
  if (!SIMPLIFIED_RACE_PAGE) return 0;
  return (index < LANE_COUNT ? -1 : 1) * START_PAIR_OFFSET;
}

function startSlotX(index) {
  return laneToX(index % LANE_COUNT) + startSlotOffset(index);
}

function startMergeOffset(runner) {
  if (!SIMPLIFIED_RACE_PAGE || FINISH_REVIEW_MODE) return 0;
  const merge = THREE.MathUtils.smoothstep(
    runner.distance,
    START_MERGE_BEGIN,
    START_MERGE_END
  );
  return runner.startSlotOffset * (1 - merge);
}

const runners = [];

function applySimplifiedRaceRenderLOD(root) {
  if (!SIMPLIFIED_RACE_PAGE) return;

  const materialCache = new Map();
  let culledDetailMeshes = 0;

  root.traverse((node) => {
    if (!node.isMesh) return;

    // Sub-pixel eye / Cue indicator spheres cost one draw each across 18
    // runners but are not readable at race-camera distance. Remove only these
    // tiny decorative spheres; limb joints, split feet, crest, Cue Band body
    // and every animated structural part stay intact.
    if (
      node.geometry?.type === "SphereGeometry" &&
      Number(node.geometry.parameters?.radius || 1) <= 0.055
    ) {
      node.visible = false;
      culledDetailMeshes += 1;
      return;
    }

    const source = node.material;
    if (!source || !source.isMeshStandardMaterial) return;

    const colorHex = source.color?.getHexString?.() || "ffffff";
    const emissiveHex = source.emissive?.getHexString?.() || "000000";
    const key = `${colorHex}:${emissiveHex}:${source.transparent ? 1 : 0}:${source.opacity ?? 1}`;

    let replacement = materialCache.get(key);
    if (!replacement) {
      replacement = new THREE.MeshLambertMaterial({
        color: source.color?.clone?.() || new THREE.Color(0xffffff),
        emissive: source.emissive?.clone?.() || new THREE.Color(0x000000),
        emissiveIntensity: Math.min(source.emissiveIntensity ?? 0, 0.9),
        transparent: Boolean(source.transparent),
        opacity: source.opacity ?? 1,
        flatShading: true
      });
      materialCache.set(key, replacement);
    }

    node.material = replacement;
  });

  root.userData.raceRenderLod = "lambert-low";
  root.userData.culledDetailMeshes = culledDetailMeshes;
  if (culledDetailMeshes > 0) {
    canvas.dataset.raceDetailCull = "1";
  }
}

const RACE_PROXY_PROFILE = {
  S: {
    body: [0.62, 0.50, 1.18],
    pelvis: [0.56, 0.46, 0.86],
    head: [0.34, 0.30, 0.54],
    collar: [0.44, 0.34, 0.58],
    limbWidth: 0.92,
    crest: 0.72,
    tailLengths: [0.46, 0.40, 0.34]
  },
  P: {
    body: [0.86, 0.67, 1.02],
    pelvis: [0.76, 0.62, 0.80],
    head: [0.44, 0.38, 0.50],
    collar: [0.58, 0.48, 0.54],
    limbWidth: 1.42,
    crest: 0.50,
    tailLengths: [0.32, 0.28, 0.23]
  },
  E: {
    // Endurance separation is carried by longitudinal trunk length, not by
    // heavier width or larger limbs. This keeps E light while making the
    // long-body morph readable against S at race distance.
    body: [0.59, 0.46, 1.40],
    pelvis: [0.53, 0.43, 1.05],
    head: [0.31, 0.27, 0.58],
    collar: [0.40, 0.32, 0.56],
    limbWidth: 0.86,
    crest: 0.66,
    tailLengths: [0.34, 0.30, 0.25]
  },
  A: {
    body: [0.69, 0.50, 0.94],
    pelvis: [0.66, 0.47, 0.76],
    head: [0.35, 0.30, 0.47],
    collar: [0.45, 0.36, 0.50],
    limbWidth: 1.04,
    crest: 0.48,
    tailLengths: [0.31, 0.28, 0.24]
  }
};

const proxyBodyGeometry = new THREE.IcosahedronGeometry(0.5, 1);
const proxyHeadGeometry = new THREE.IcosahedronGeometry(0.5, 1);
const proxyNeckGeometry = new THREE.CylinderGeometry(0.12, 0.18, 1, 6);
const proxyLegGeometry = new THREE.CylinderGeometry(0.075, 0.10, 1, 6);
const proxyLowerLegGeometry = new THREE.CylinderGeometry(0.050, 0.070, 1, 6);
const proxyCannonGeometry = new THREE.CylinderGeometry(0.034, 0.048, 1, 5);
const proxyTailGeometry = new THREE.CylinderGeometry(0.040, 0.070, 1, 5);
const proxyCrestGeometry = new THREE.CylinderGeometry(0.045, 0.12, 1, 4);
const proxyMuzzleGeometry = new THREE.ConeGeometry(0.11, 0.36, 5);
const proxyCueGeometry = new THREE.BoxGeometry(0.44, 0.07, 0.11);
const proxyFootGeometry = new THREE.BoxGeometry(0.16, 0.065, 0.30);
const proxyToeGeometry = new THREE.BoxGeometry(0.075, 0.055, 0.28);
const proxyTailBladeGeometry = new THREE.BoxGeometry(0.10, 0.055, 0.28);
const proxyShadowGeometry = new THREE.CircleGeometry(1, 12);

let simplifiedRaceProxyPool = null;

function makeRaceProxyInstances(geometry, material, maxInstances) {
  const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function ensureSimplifiedRaceProxyPool() {
  if (!SIMPLIFIED_RACE_PAGE || simplifiedRaceProxyPool) return;

  const primaryMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true,
    fog: true
  });
  const secondaryMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true,
    fog: true
  });
  const darkMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true,
    fog: true
  });
  const cueMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    fog: true
  });

  simplifiedRaceProxyPool = {
    chest: makeRaceProxyInstances(proxyBodyGeometry, primaryMaterial, RUNNER_COUNT * 3),
    pelvis: makeRaceProxyInstances(proxyBodyGeometry, secondaryMaterial, RUNNER_COUNT),
    neck: makeRaceProxyInstances(proxyNeckGeometry, primaryMaterial, RUNNER_COUNT),
    head: makeRaceProxyInstances(proxyHeadGeometry, primaryMaterial, RUNNER_COUNT),
    muzzle: makeRaceProxyInstances(proxyMuzzleGeometry, secondaryMaterial, RUNNER_COUNT),
    crest: makeRaceProxyInstances(proxyCrestGeometry, secondaryMaterial, RUNNER_COUNT),
    tail: makeRaceProxyInstances(proxyTailGeometry, secondaryMaterial, RUNNER_COUNT * 3),
    tailBlade: makeRaceProxyInstances(proxyTailBladeGeometry, secondaryMaterial, RUNNER_COUNT),
    cue: makeRaceProxyInstances(proxyCueGeometry, cueMaterial, RUNNER_COUNT),
    upperLeg: makeRaceProxyInstances(proxyLegGeometry, primaryMaterial, RUNNER_COUNT * 4),
    lowerLeg: makeRaceProxyInstances(proxyLowerLegGeometry, darkMaterial, RUNNER_COUNT * 4),
    cannon: makeRaceProxyInstances(proxyCannonGeometry, primaryMaterial, RUNNER_COUNT * 4),
    foot: makeRaceProxyInstances(proxyFootGeometry, darkMaterial, RUNNER_COUNT * 4),
    toe: makeRaceProxyInstances(proxyToeGeometry, darkMaterial, RUNNER_COUNT * 8),
    shadow: makeRaceProxyInstances(proxyShadowGeometry, shadowMaterial, RUNNER_COUNT)
  };

  canvas.dataset.raceProxyRepresentation = "instanced-canonical-rig";
  canvas.dataset.raceProxyDrawCalls = String(Object.keys(simplifiedRaceProxyPool).length);
  canvas.dataset.raceProxyCueBand = "1";
  canvas.dataset.raceProxySplitFoot = "1";
  canvas.dataset.raceProxyUpdateMode = "canonical-direct";
  canvas.dataset.raceProxyShading = "lambert-structural";
  canvas.dataset.eProxyBodyLength = String(RACE_PROXY_PROFILE.E.body[2]);
  canvas.dataset.eProxyPelvisLength = String(RACE_PROXY_PROFILE.E.pelvis[2]);
}

function copyMotionState(from, to) {
  if (!from || !to) return;
  for (const key of ["turnLean", "accelLean", "neckLag", "headLag"]) {
    if (Number.isFinite(from[key])) to[key] = from[key];
  }
  if (Array.isArray(from.tailPitchState)) {
    to.tailPitchState = [...from.tailPitchState];
  }
  if (Array.isArray(from.tailYawState)) {
    to.tailYawState = [...from.tailYawState];
  }
}

function createSimplifiedRaceProxy(morph, color, sourceRoot) {
  const profile = RACE_PROXY_PROFILE[morph];
  const sourceUd = sourceRoot.userData;
  const root = new THREE.Object3D();

  const bodyMaster = new THREE.Object3D();
  bodyMaster.position.copy(sourceUd.bodyMaster.position);
  root.add(bodyMaster);

  const chestPivot = new THREE.Object3D();
  chestPivot.position.copy(sourceUd.chestPivot.position);
  bodyMaster.add(chestPivot);

  const pelvisPivot = new THREE.Object3D();
  pelvisPivot.position.copy(sourceUd.pelvisPivot.position);
  bodyMaster.add(pelvisPivot);

  // These are intentionally transform-only nodes. The canonical pose functions
  // update them, but the proxy does not spend draw calls on the hidden waist/keel.
  const waist = new THREE.Object3D();
  waist.position.copy(sourceUd.waist.position);
  bodyMaster.add(waist);

  const waistPart = new THREE.Object3D();
  waistPart.scale.set(
    profile.body[0] * 0.80,
    profile.body[1] * 0.72,
    0.78
  );
  waist.add(waistPart);

  const keel = new THREE.Object3D();
  keel.position.copy(sourceUd.keel.position);
  bodyMaster.add(keel);

  const baseColor = new THREE.Color(color);
  const colors = {
    primary: baseColor.clone(),
    secondary: baseColor.clone().multiplyScalar(0.76),
    dark: baseColor.clone().multiplyScalar(0.46),
    cue: baseColor.clone().lerp(new THREE.Color(0xbef7ff), 0.58),
    shadow: new THREE.Color(0x000000)
  };

  const chest = new THREE.Object3D();
  chest.scale.set(...profile.body);
  chestPivot.add(chest);

  const collar = new THREE.Object3D();
  collar.position.set(
    sourceUd.neckPivot.position.x,
    sourceUd.neckPivot.position.y - 0.02,
    sourceUd.neckPivot.position.z - 0.18
  );
  collar.scale.set(...profile.collar);
  chestPivot.add(collar);

  const pelvis = new THREE.Object3D();
  pelvis.scale.set(...profile.pelvis);
  pelvisPivot.add(pelvis);

  const neckPivot = new THREE.Object3D();
  neckPivot.position.copy(sourceUd.neckPivot.position);
  chestPivot.add(neckPivot);

  const neckLen = Math.max(0.36, sourceUd.headPivot.position.z + 0.14);
  const neck = new THREE.Object3D();
  neck.position.set(0, 0, neckLen * 0.44);
  const neckWidth =
    morph === "P" ? 1.15 : morph === "A" ? 0.98 : morph === "S" ? 0.94 : 0.90;
  neck.scale.set(
    neckWidth,
    neckLen,
    neckWidth
  );
  neck.rotation.x = Math.PI / 2;
  neckPivot.add(neck);

  const headPivot = new THREE.Object3D();
  headPivot.position.copy(sourceUd.headPivot.position);
  neckPivot.add(headPivot);

  const headPart = new THREE.Object3D();
  headPart.position.set(0, 0, profile.head[2] * 0.22);
  headPart.scale.set(...profile.head);
  headPivot.add(headPart);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.025, profile.head[2] * 0.73);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(
    morph === "P" ? 1.18 : 0.90,
    morph === "S" ? 1.08 : 0.92,
    morph === "P" ? 1.18 : 0.90
  );
  headPivot.add(muzzle);

  const crest = new THREE.Object3D();
  crest.position.set(0, 0.12, -profile.crest * 0.34);
  crest.scale.set(1, profile.crest, 1);
  crest.rotation.x = Math.PI / 2;
  headPivot.add(crest);

  const cue = new THREE.Object3D();
  cue.position.set(0, 0.10, profile.head[2] * 0.32);
  cue.scale.set(
    Math.max(0.72, profile.head[0] * 1.85),
    1,
    Math.max(0.72, profile.head[2] * 1.10)
  );
  headPivot.add(cue);

  const tailBase = new THREE.Object3D();
  const sourceTailBase = sourceUd.tailSegments?.[0]?.parent;
  if (sourceTailBase) {
    tailBase.position.copy(sourceTailBase.position);
    tailBase.rotation.copy(sourceTailBase.rotation);
  } else {
    tailBase.position.set(0, 0, -0.65);
  }
  tailBase.position.z = -profile.pelvis[2] * 0.50;
  pelvisPivot.add(tailBase);

  const tailSegments = [];
  const tailParts = [];
  let tailParent = tailBase;
  profile.tailLengths.forEach((segmentLength, index) => {
    const joint = new THREE.Object3D();
    if (index > 0) joint.position.z = -profile.tailLengths[index - 1];
    tailParent.add(joint);

    const part = new THREE.Object3D();
    part.position.set(0, 0, -segmentLength / 2);
    part.scale.set(1, segmentLength, 1);
    part.rotation.x = Math.PI / 2;
    joint.add(part);

    tailSegments.push(joint);
    tailParts.push(part);
    tailParent = joint;
  });

  const tailBlade = new THREE.Object3D();
  tailBlade.position.set(0, 0, -0.15);
  tailBlade.scale.set(
    morph === "A" ? 1.45 : morph === "P" ? 1.08 : 1.18,
    morph === "P" ? 1.10 : 0.90,
    morph === "S" ? 1.28 : morph === "E" ? 1.05 : 0.92
  );
  tailParent.add(tailBlade);

  const sourceLegs = sourceUd.legs ? Object.values(sourceUd.legs) : [];
  const legs = sourceLegs.map((sourceLeg) => {
    const parent = sourceLeg.fore ? chestPivot : pelvisPivot;

    const hip = new THREE.Object3D();
    hip.position.copy(sourceLeg.hip.position);
    parent.add(hip);

    const upper = new THREE.Object3D();
    upper.position.set(0, -sourceLeg.upperLen / 2, 0.045);
    upper.scale.set(profile.limbWidth, sourceLeg.upperLen, profile.limbWidth);
    hip.add(upper);

    const knee = new THREE.Object3D();
    knee.position.copy(sourceLeg.knee.position);
    hip.add(knee);

    const lower = new THREE.Object3D();
    lower.position.set(0, -sourceLeg.lowerLen / 2, 0.05);
    lower.scale.set(profile.limbWidth, sourceLeg.lowerLen, profile.limbWidth);
    knee.add(lower);

    const ankle = new THREE.Object3D();
    ankle.position.copy(sourceLeg.ankle.position);
    knee.add(ankle);

    const cannon = new THREE.Object3D();
    cannon.position.set(0, -sourceLeg.cannonLen / 2, 0.04);
    cannon.scale.set(
      profile.limbWidth,
      sourceLeg.cannonLen,
      profile.limbWidth
    );
    ankle.add(cannon);

    const foot = new THREE.Object3D();
    foot.position.copy(sourceLeg.foot.position);
    ankle.add(foot);

    const footPart = new THREE.Object3D();
    footPart.position.set(0, -0.015, 0.10);
    footPart.scale.set(
      morph === "P" ? 1.30 : morph === "A" ? 1.12 : 0.96,
      morph === "P" ? 1.16 : 0.96,
      morph === "S" ? 1.18 : morph === "E" ? 1.08 : 0.98
    );
    footPart.rotation.x = -0.08;
    foot.add(footPart);

    const toes = [-1, 1].map((toeSide) => {
      const toe = new THREE.Object3D();
      toe.position.set(toeSide * (morph === "P" ? 0.070 : 0.050), -0.01, morph === "P" ? 0.25 : 0.23);
      toe.scale.set(
        morph === "P" ? 1.18 : morph === "A" ? 0.92 : 0.84,
        morph === "P" ? 1.18 : 0.90,
        morph === "S" ? 1.12 : morph === "E" ? 1.05 : 0.98
      );
      toe.rotation.x = -0.08;
      toe.rotation.y = toeSide * (morph === "A" ? 0.11 : 0.07);
      foot.add(toe);
      return toe;
    });

    return {
      hip,
      knee,
      ankle,
      foot,
      upper,
      lower,
      cannon,
      footPart,
      toes,
      phaseOffset: sourceLeg.phaseOffset,
      upperLen: sourceLeg.upperLen,
      lowerLen: sourceLeg.lowerLen,
      cannonLen: sourceLeg.cannonLen,
      side: sourceLeg.side,
      fore: sourceLeg.fore,
      stanceActive: false,
      stanceAnchor: 0,
      ikClamped: false
    };
  });

  const shadow = new THREE.Object3D();
  shadow.position.set(0, 0.025, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(
    morph === "P" ? 0.92 : morph === "A" ? 0.72 : 0.76,
    morph === "S" || morph === "E" ? 1.45 : morph === "P" ? 1.18 : 1.05,
    1
  );
  root.add(shadow);

  const gait =
    morph === "S" ? S_GAIT :
      morph === "P" ? P_GAIT :
        morph === "E" ? E_GAIT : A_GAIT;

  root.userData = {
    cfg: sourceUd.cfg,
    morphKey: morph,
    index: sourceUd.index,
    bodyMaster,
    chestPivot,
    pelvisPivot,
    waist,
    keel,
    neckPivot,
    headPivot,
    tailSegments,
    legs,
    phase: sourceUd.phase,
    turnLean: sourceUd.turnLean || 0,
    accelLean: sourceUd.accelLean || 0,
    neckLag: sourceUd.neckLag || 0,
    headLag: sourceUd.headLag || 0,
    tailPitchState: tailSegments.map((_, i) => sourceUd.tailPitchState?.[i] || 0),
    tailYawState: tailSegments.map((_, i) => sourceUd.tailYawState?.[i] || 0),
    strideLength: sourceUd.strideLength || gait.minStrideWorld,
    maxStanceSlip: 0,
    minBodyY: gait.baseY,
    maxBodyY: gait.baseY,
    maxBank: 0,
    maxFlex: 0
  };

  const motionRunner = {
    morph,
    cfg: sourceUd.cfg,
    group: root,
    speed: 0,
    targetSpeed: 0,
    distance: 0,
    phaseBias: 0
  };

  root.userData.raceProxy = {
    profile,
    colors,
    chest,
    collar,
    waistPart,
    pelvis,
    neck,
    headPart,
    muzzle,
    crest,
    cue,
    tailParts,
    tailBlade,
    shadow,
    legs,
    motionRunner
  };

  return root;
}

function updateSimplifiedRaceProxyCanonicalPose(runner, dt) {
  if (!runner.raceProxy || runner.visualSwap) return;

  const fullUd = runner.group.userData;
  const proxyUd = runner.raceProxy.userData;
  const proxyMeta = proxyUd.raceProxy;
  const motionRunner = proxyMeta.motionRunner;

  runner.raceProxy.position.set(runner.laneX, 0, runner.distance);

  // Phase/stride come from the same fixed-60-Hz race simulation as the full
  // runner. The exact already-reviewed morph pose function then solves this
  // lightweight rig directly; no sine-only or static proxy gait exists.
  proxyUd.phase = fullUd.phase;
  proxyUd.strideLength = fullUd.strideLength;

  motionRunner.speed = runner.speed;
  motionRunner.targetSpeed = runner.targetSpeed;
  motionRunner.distance = runner.distance;
  motionRunner.phaseBias = runner.phaseBias;

  if (runner.morph === "S") {
    updateSprintPose(motionRunner, runner.renderLateralVelocity || 0, dt);
  } else if (runner.morph === "P") {
    updatePowerPose(motionRunner, runner.renderLateralVelocity || 0, dt);
  } else if (runner.morph === "E") {
    updateEndurePose(motionRunner, runner.renderLateralVelocity || 0, dt);
  } else if (runner.morph === "A") {
    updateAgilityPose(motionRunner, runner.renderLateralVelocity || 0, dt);
  }
}

function setProxyInstance(mesh, index, part, color) {
  mesh.setMatrixAt(index, part.matrixWorld);
  mesh.setColorAt(index, color);
}

function syncSimplifiedRaceProxyInstances() {
  if (!simplifiedRaceProxyPool) return;

  const counts = {
    chest: 0,
    pelvis: 0,
    neck: 0,
    head: 0,
    muzzle: 0,
    crest: 0,
    tail: 0,
    tailBlade: 0,
    cue: 0,
    upperLeg: 0,
    lowerLeg: 0,
    cannon: 0,
    foot: 0,
    toe: 0,
    shadow: 0
  };

  runners.forEach((runner) => {
    if (runner.renderFull || !runner.raceProxy || runner.visualSwap) return;
    if (
      Number.isInteger(PROXY_REVIEW_RUNNER) &&
      runner.id !== PROXY_REVIEW_RUNNER
    ) {
      return;
    }

    const ud = runner.raceProxy.userData.raceProxy;
    runner.raceProxy.updateMatrixWorld(true);

    setProxyInstance(simplifiedRaceProxyPool.chest, counts.chest++, ud.chest, ud.colors.primary);
    setProxyInstance(simplifiedRaceProxyPool.chest, counts.chest++, ud.waistPart, ud.colors.primary);
    setProxyInstance(simplifiedRaceProxyPool.chest, counts.chest++, ud.collar, ud.colors.primary);
    setProxyInstance(simplifiedRaceProxyPool.pelvis, counts.pelvis++, ud.pelvis, ud.colors.secondary);
    setProxyInstance(simplifiedRaceProxyPool.neck, counts.neck++, ud.neck, ud.colors.primary);
    setProxyInstance(simplifiedRaceProxyPool.head, counts.head++, ud.headPart, ud.colors.primary);
    setProxyInstance(simplifiedRaceProxyPool.muzzle, counts.muzzle++, ud.muzzle, ud.colors.secondary);
    setProxyInstance(simplifiedRaceProxyPool.crest, counts.crest++, ud.crest, ud.colors.secondary);
    setProxyInstance(simplifiedRaceProxyPool.cue, counts.cue++, ud.cue, ud.colors.cue);
    setProxyInstance(simplifiedRaceProxyPool.tailBlade, counts.tailBlade++, ud.tailBlade, ud.colors.secondary);
    setProxyInstance(simplifiedRaceProxyPool.shadow, counts.shadow++, ud.shadow, ud.colors.shadow);

    ud.tailParts.forEach((tailPart, index) => {
      setProxyInstance(
        simplifiedRaceProxyPool.tail,
        counts.tail++,
        tailPart,
        index === 0 ? ud.colors.secondary : ud.colors.primary
      );
    });

    ud.legs.forEach((leg) => {
      setProxyInstance(
        simplifiedRaceProxyPool.upperLeg,
        counts.upperLeg++,
        leg.upper,
        leg.fore ? ud.colors.primary : ud.colors.secondary
      );
      setProxyInstance(
        simplifiedRaceProxyPool.lowerLeg,
        counts.lowerLeg++,
        leg.lower,
        ud.colors.dark
      );
      setProxyInstance(
        simplifiedRaceProxyPool.cannon,
        counts.cannon++,
        leg.cannon,
        leg.fore ? ud.colors.primary : ud.colors.secondary
      );
      setProxyInstance(
        simplifiedRaceProxyPool.foot,
        counts.foot++,
        leg.footPart,
        ud.colors.dark
      );
      leg.toes.forEach((toe) => {
        setProxyInstance(simplifiedRaceProxyPool.toe, counts.toe++, toe, ud.colors.dark);
      });
    });
  });

  Object.entries(simplifiedRaceProxyPool).forEach(([key, mesh]) => {
    mesh.count = counts[key];
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  canvas.dataset.raceProxyInstanceCount = String(counts.pelvis);
  if (Number.isInteger(PROXY_REVIEW_RUNNER)) {
    canvas.dataset.proxyReviewRunner = String(PROXY_REVIEW_RUNNER);
  }
}

function updateSimplifiedRaceLodSelection() {
  if (!SIMPLIFIED_RACE_PAGE || runners.length === 0) return;

  // The 18-runner race now renders every subject through the same articulated
  // instanced body. This removes the last high-draw procedural runner from the
  // race scene without changing the canonical S/P/E/A gait solver.
  let proxyCount = 0;
  let visualSwapCount = 0;
  runners.forEach((runner) => {
    runner.renderFull = false;
    runner.group.visible = false;
    if (runner.visualSwap) {
      visualSwapCount += 1;
    } else if (runner.raceProxy) {
      proxyCount += 1;
    }
  });

  canvas.dataset.fullRunnerCount = "0";
  canvas.dataset.fullRunnerBudget = "0";
  canvas.dataset.proxyRunnerCount = String(proxyCount);
  canvas.dataset.visualSwapRunnerCount = String(visualSwapCount);
  canvas.dataset.raceProxyLod = "1";
  canvas.dataset.raceFocusRepresentation = "canonical-instanced";
}

function createRunners() {
  const morphKeys = ["S", "P", "E", "A"];
  ensureSimplifiedRaceProxyPool();

  for (let i = 0; i < RUNNER_COUNT; i += 1) {
    const morph = morphKeys[i % morphKeys.length];
    const creature = createCreature(morph, COLORS[i % COLORS.length], i);
    let raceProxy = null;
    if (SIMPLIFIED_RACE_PAGE) {
      applySimplifiedRaceVariation(creature, morph, i);
      applySimplifiedRaceRenderLOD(creature);
      raceProxy = createSimplifiedRaceProxy(
        morph,
        COLORS[i % COLORS.length],
        creature
      );
    }
    const lane = i % LANE_COUNT;
    const row = Math.floor(i / LANE_COUNT);
    const initialStartOffset = startSlotOffset(i);

    const runner = {
      id: i,
      name: `Runner ${String(i + 1).padStart(2, "0")}`,
      morph,
      cfg: MORPHS[morph],
      group: creature,
      lane,
      targetLane: lane,
      startSlotOffset: initialStartOffset,
      laneX: SIMPLIFIED_RACE_PAGE ? startSlotX(i) : laneToX(lane),
      distance: SIMPLIFIED_RACE_PAGE
        ? START_LINE_Z
        : -row * 3.2 - seeded(i, 4) * 1.5,
      speed: 0,
      targetSpeed: 0,
      phaseBias: seeded(i, 8) * Math.PI * 2,
      staminaBias: 0.96 + seeded(i, 7) * 0.08,
      speedBias: 0.965 + seeded(i, 3) * 0.07,
      nextLaneDecision: 190 + seeded(i, 11) * 210,
      laneChangeStartedAt: -999,
      laneHoldUntil: -999,
      laneDecisionCount: 0,
      lastLaneDecisionCurrentGap: 22,
      lastLaneDecisionChosenGap: 22,
      lastLaneDecisionChosenRear: 12,
      lastLaneDecisionScoreGain: 0,
      trafficFactor: 1,
      minTrafficFactor: 1,
      trafficGapAhead: 22,
      finishTime: null,
      stamina: 1.0,
      fatigue: 0.0,
      pressure: 0.0,
      creatureState: "FRESH",
      agent: createRunnerAgentState(i),
      raceProxy,
      visualSwap: null,
      renderFull: !SIMPLIFIED_RACE_PAGE
    };

    runner.visualSwap = createRaceVisualSwap(runner);
    creature.position.set(runner.laneX, 0, runner.distance);
    // The simplified race keeps the procedural source rig detached from the
    // render scene. It remains the canonical motion/state source, while the
    // visible race body is emitted through the shared instanced proxy pool.
    // Detaching avoids Three.js recursively updating hundreds of hidden source
    // mesh matrices every rendered frame.
    if (!SIMPLIFIED_RACE_PAGE) {
      scene.add(creature);
    }
    creature.visible = !SIMPLIFIED_RACE_PAGE;
    if (raceProxy) {
      raceProxy.position.set(runner.laneX, 0, runner.distance);
    }
    runners.push(runner);

    if (!SIMPLIFIED_GAIT_PAGE || i < 4) {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = SIMPLIFIED_GAIT_PAGE
        ? `${morph} · ${MORPHS[morph].label}`
        : `${runner.name} · ${morph}`;
      runnerSelect.append(option);

      if (SIMPLIFIED_RACE_PAGE && agentTargetSelect) {
        const agentOption = document.createElement("option");
        agentOption.value = String(i);
        agentOption.textContent = `${runner.name} · ${morph}`;
        agentTargetSelect.append(agentOption);
      }
    }
  }
}

function resetRace() {
  raceTime = FINISH_REVIEW_MODE ? 5.0 : 0;
  agentHistoryRecordedForRace = false;
  agentFeedbackRunner = -1;
  agentFeedbackCommand = "NEUTRAL";
  agentFeedbackUntil = -999;
  if (agentFeedbackEl) agentFeedbackEl.classList.add("hidden");
  canvas.dataset.agentFeedbackVisible = "0";
  simulationAccumulator = 0;
  finished = false;
  paused = false;
  raceDirector.camera = "PACK";
  raceDirector.focusId = ENTRY_RUNNER_ID;
  raceDirector.reason = "START";
  raceDirector.holdUntil = 0;
  raceDirector.lastLeaderId = 0;
  raceDirector.lastDecisionAt = -999;
  raceDirector.lastBreakawayAt = -999;
  raceDirector.accelerationShown = false;
  raceDirector.shotHistory = [];
  raceDirector.fullShotLog = FULL_DIRECTOR_REVIEW_MODE
    ? [{ t: 0, camera: "PACK", reason: "START", focus: 0 }]
    : [];
  canvas.dataset.directorDecisionCount = "0";
  canvas.dataset.directorAccelerationShown = "0";
  canvas.dataset.directorAccelerationGap = "0";
  canvas.dataset.directorOvertakeGap = "0";
  canvas.dataset.directorOvertakeClosingSpeed = "0";
  canvas.dataset.directorOvertakeAhead = "";
  canvas.dataset.directorOvertakeChallenger = "";
  canvas.dataset.directorShotHistory = "";
  canvas.dataset.directorCutCount = "0";
  canvas.dataset.directorReason = "START";
  canvas.dataset.directorFocus = String(ENTRY_RUNNER_ID);
  canvas.dataset.finishReview = FINISH_REVIEW_MODE ? "1" : "0";
  canvas.dataset.fullDirectorReview = FULL_DIRECTOR_REVIEW_MODE ? "1" : "0";
  canvas.dataset.directorFullShotLog = FULL_DIRECTOR_REVIEW_MODE
    ? JSON.stringify(raceDirector.fullShotLog)
    : "[]";
  canvas.dataset.directorFullShotCount = FULL_DIRECTOR_REVIEW_MODE ? "1" : "0";
  previousAppliedCamera = "PACK";
  selectedRunner = ENTRY_RUNNER_ID;
  runnerSelect.value = String(ENTRY_RUNNER_ID);
  agentTargetRunner = ENTRY_RUNNER_ID;
  if (agentTargetSelect) agentTargetSelect.value = String(ENTRY_RUNNER_ID);
  startSequenceElapsed = 0;
  raceStarted = !START_SEQUENCE_ENABLED;
  pauseButton.textContent = "PAUSE";
  pauseButton.disabled = START_SEQUENCE_ENABLED;
  raceStateEl.textContent = START_SEQUENCE_ENABLED ? "READY" : "RUNNING";
  canvas.dataset.startSequence = START_SEQUENCE_ENABLED ? "1" : "0";
  canvas.dataset.startPhase = START_SEQUENCE_ENABLED ? "READY" : "SKIPPED";
  canvas.dataset.startElapsed = "0.000";
  canvas.dataset.startGoRaceTime = "";
  if (startSequenceEl) {
    startSequenceEl.classList.toggle("hidden", !START_SEQUENCE_ENABLED);
    startSequenceEl.setAttribute(
      "aria-hidden",
      START_SEQUENCE_ENABLED ? "false" : "true"
    );
    startSequenceEl.dataset.phase = START_SEQUENCE_ENABLED ? "READY" : "SKIPPED";
  }
  if (startSequenceLabelEl) {
    startSequenceLabelEl.textContent = START_SEQUENCE_ENABLED ? "READY" : "";
  }
  canvas.dataset.agentModel = "command-only-creature-resolved";
  canvas.dataset.agentTargetRunner = String(ENTRY_RUNNER_ID);
  canvas.dataset.agentCommand = "NEUTRAL";
  canvas.dataset.agentRunnerId = "";
  canvas.dataset.agentCommandUntil = "";
  canvas.dataset.entryAgentAuto = agentAutoEnabled ? "1" : "0";
  canvas.dataset.entryAgentAutoCommandCount = "0";
  canvas.dataset.entryAgentAutoPushCount = "0";
  canvas.dataset.entryAgentAutoConserveCount = "0";
  canvas.dataset.entryAgentAutoHistory = "";
  canvas.dataset.resultReady = "0";
  canvas.dataset.winnerDeclared = "0";
  canvas.dataset.winnerId = "";
  canvas.dataset.winningTime = "";
  canvas.dataset.finalClassification = "[]";
  if (resultPanel) {
    resultPanel.classList.add("hidden");
    resultPanel.setAttribute("aria-hidden", "true");
  }
  if (resultListEl) resultListEl.replaceChildren();
  if (winnerNameEl) winnerNameEl.textContent = "—";
  if (winningTimeEl) winningTimeEl.textContent = "—";
  if (resultRaceTimeEl) resultRaceTimeEl.textContent = "—";

  if (SIMPLIFIED_RACE_PAGE) {
    canvas.dataset.startLayout = "18-wide-single-line";
    canvas.dataset.startSlotCount = String(RUNNER_COUNT);
    canvas.dataset.startLineZ = START_LINE_Z.toFixed(2);
    canvas.dataset.startMergeBegin = String(START_MERGE_BEGIN);
    canvas.dataset.startMergeEnd = String(START_MERGE_END);
    canvas.dataset.startSlotXs = JSON.stringify(
      runners.map((_, index) => Number(startSlotX(index).toFixed(3)))
    );
    canvas.dataset.startSlotDistances = JSON.stringify(
      runners.map(() => START_LINE_Z)
    );
  }

  runners.forEach((runner, i) => {
    const row = Math.floor(i / LANE_COUNT);
    const useSingleLineStart = SIMPLIFIED_RACE_PAGE && !FINISH_REVIEW_MODE;
    runner.lane = i % LANE_COUNT;
    runner.targetLane = runner.lane;
    runner.startSlotOffset = startSlotOffset(i);
    runner.laneX = useSingleLineStart
      ? startSlotX(i)
      : laneToX(runner.lane);
    runner.distance = useSingleLineStart
      ? START_LINE_Z
      : -row * 3.2 -
        seeded(i, 4) * 1.5 +
        (FINISH_REVIEW_MODE ? RACE_DISTANCE - 215 : 0);
    runner.speed = 0;
    runner.targetSpeed = 0;
    runner.finishTime = null;
    runner.stamina = AGENT_BALANCE_REVIEW_MODE && i === 0 ? 0.72 : 1.0;
    runner.fatigue = AGENT_BALANCE_REVIEW_MODE && i === 0 ? 0.31 : 0.0;
    runner.pressure = 0.0;
    runner.creatureState = "FRESH";
    runner.agent.command = "NEUTRAL";
    runner.agent.commandIssuedAt = -999;
    runner.agent.commandUntil = -999;
    runner.agent.response = 0;
    runner.agent.autoNextDecisionAt = 0;
    runner.agent.autoCommandCount = 0;
    runner.agent.autoPushCount = 0;
    runner.agent.autoConserveCount = 0;
    runner.agent.autoHistory = [];
    runner.agent.compatResponseIntegral = 0;
    runner.agent.compatResponseDuration = 0;
    runner.agent.compatPushResponseIntegral = 0;
    runner.agent.compatPushResponseDuration = 0;
    runner.agent.compatConserveResponseIntegral = 0;
    runner.agent.compatConserveResponseDuration = 0;
    runner.agent.lastCommandSource = "NONE";
    runner.agent.lastResult = "NEUTRAL";
    runner.agent.commandFactor = 1;
    runner.agent.fatigueFactor = 1 - runner.fatigue * 0.08;
    runner.agent.effectiveFactor = runner.agent.fatigueFactor;
    runner.nextLaneDecision = 190 + seeded(i, 11) * 210;
    runner.laneChangeStartedAt = -999;
    runner.laneHoldUntil = -999;
    runner.laneDecisionCount = 0;
    runner.lastLaneDecisionCurrentGap = 22;
    runner.lastLaneDecisionChosenGap = 22;
    runner.lastLaneDecisionChosenRear = 12;
    runner.lastLaneDecisionScoreGain = 0;
    runner.trafficFactor = 1;
    runner.minTrafficFactor = 1;
    runner.trafficGapAhead = 22;
    runner.group.position.set(runner.laneX, 0, runner.distance);
    if (runner.visualSwap) {
      runner.visualSwap.root.position.set(runner.laneX, 0, runner.distance);
      runner.visualSwap.root.rotation.set(0, 0, 0);
      if (runner.visualSwap.mixer) runner.visualSwap.mixer.setTime(0);
    }
    if (runner.raceProxy) {
      runner.raceProxy.position.set(runner.laneX, 0, runner.distance);
    }
    runner.renderFull = !SIMPLIFIED_RACE_PAGE;
    runner.group.visible = runner.renderFull;
  });

  if (POSITIONING_REVIEW_MODE) {
    const placeReviewRunner = (runner, lane, distance) => {
      runner.lane = lane;
      runner.targetLane = lane;
      runner.startSlotOffset = 0;
      runner.laneX = laneToX(lane);
      runner.distance = distance;
      runner.speed = 0;
      runner.targetSpeed = 0;
      runner.group.position.set(runner.laneX, 0, runner.distance);
      if (runner.raceProxy) {
        runner.raceProxy.position.set(runner.laneX, 0, runner.distance);
      }
      if (runner.visualSwap) {
        runner.visualSwap.root.position.set(runner.laneX, 0, runner.distance);
      }
    };

    runners.forEach((runner, index) => {
      placeReviewRunner(
        runner,
        runner.id % LANE_COUNT,
        140 - index * 4.0
      );
      runner.nextLaneDecision = Number.POSITIVE_INFINITY;
    });

    const subject =
      runners.find((runner) => runner.morph === POSITIONING_REVIEW_MORPH) ||
      runners[0];
    const reviewOthers = runners.filter((runner) => runner.id !== subject.id);
    const blocker = reviewOthers[0];
    const rightFront = reviewOthers[1];
    const rightRear = reviewOthers[2];
    const leftFront = reviewOthers[3];
    const leftRear = reviewOthers[4];

    placeReviewRunner(subject, 4, 220);
    placeReviewRunner(blocker, 4, 225);

    if (POSITIONING_REVIEW_TIGHT) {
      // Lane 3 is safe but only modestly clearer. Standard morphs should hold
      // their line; A may exploit the smaller opportunity through lower
      // lateral shift cost and a lower meaningful-gain threshold.
      placeReviewRunner(leftFront, 3, 226.6);
      placeReviewRunner(leftRear, 3, 214.0);
      placeReviewRunner(rightFront, 5, 223.5);
      placeReviewRunner(rightRear, 5, 218.0);
    } else {
      placeReviewRunner(rightFront, 5, 223.5);
      placeReviewRunner(rightRear, 5, 218.0);
    }

    subject.nextLaneDecision = 200;
    subject.speedBias = 1.03;
    blocker.speedBias = 0.82;
    rightFront.speedBias = 0.96;
    rightRear.speedBias = 0.98;
    if (leftFront) leftFront.speedBias = 0.96;
    if (leftRear) leftRear.speedBias = 0.98;

    canvas.dataset.positioningReview = "1";
    canvas.dataset.positioningReviewSubject = String(subject.id);
    canvas.dataset.positioningReviewSubjectMorph = subject.morph;
    canvas.dataset.positioningReviewTight =
      POSITIONING_REVIEW_TIGHT ? "1" : "0";
    canvas.dataset.positioningReviewBlockedLane = "4";
    canvas.dataset.positioningReviewExpectedLane = "3";
  }
}

function forwardGapAtX(runner, targetX, limit = 22) {
  let best = limit;
  const lateralTolerance = LANE_WIDTH * 0.56;

  for (const other of runners) {
    if (other.id === runner.id || other.finishTime !== null) continue;
    if (Math.abs(other.laneX - targetX) > lateralTolerance) continue;

    const gap = other.distance - runner.distance;
    if (gap > 0 && gap < best) best = gap;
  }

  return best;
}

function rearGapAtX(runner, targetX, limit = 12) {
  let best = limit;
  const lateralTolerance = LANE_WIDTH * 0.56;

  for (const other of runners) {
    if (other.id === runner.id || other.finishTime !== null) continue;
    if (Math.abs(other.laneX - targetX) > lateralTolerance) continue;

    const gap = runner.distance - other.distance;
    if (gap > 0 && gap < best) best = gap;
  }

  return best;
}

function positioningTraits(runner) {
  if (runner.morph === "A") {
    return {
      profile: "agility-v1",
      shiftCost: 0.18,
      clearRecheckDistance: 55,
      minForwardGain: 1.4,
      minScoreGain: 0.8,
      holdSeconds: 2.2,
      successRecheckDistance: 90,
      retryDistance: 32
    };
  }

  return {
    profile: "standard-v1",
    shiftCost: 0.42,
    clearRecheckDistance: 70,
    minForwardGain: 2.0,
    minScoreGain: 2.5,
    holdSeconds: 3.2,
    successRecheckDistance: 120,
    retryDistance: 45
  };
}

function laneOpportunityScore(runner, lane) {
  const targetX = laneToX(lane);
  const forward = forwardGapAtX(runner, targetX, 22);
  const rear = rearGapAtX(runner, targetX, 12);
  const rearPenalty = rear < 4.5 ? (4.5 - rear) * 3.0 : 0;
  const traits = positioningTraits(runner);
  const shiftCost = Math.abs(targetX - runner.laneX) * traits.shiftCost;

  return {
    lane,
    forward,
    rear,
    score: forward - rearPenalty - shiftCost
  };
}

function computeTrafficSpeedFactor(runner) {
  if (!SIMPLIFIED_RACE_PAGE || runner.finishTime !== null) return 1;

  const gap = forwardGapAtX(runner, runner.laneX, 10);
  runner.trafficGapAhead = gap;

  let factor = 1;
  if (gap < 7.5) {
    const clearance = THREE.MathUtils.clamp((gap - 1.0) / 6.5, 0, 1);
    factor = THREE.MathUtils.lerp(0.86, 1, clearance);
  }

  runner.trafficFactor = factor;
  runner.minTrafficFactor = Math.min(runner.minTrafficFactor ?? 1, factor);
  return factor;
}

function maybeChangeLane(runner) {
  if (
    runner.distance < Math.max(runner.nextLaneDecision, START_MERGE_END + 25) ||
    runner.distance > RACE_DISTANCE - 180 ||
    raceTime < runner.laneHoldUntil
  ) {
    return;
  }

  const currentLane = THREE.MathUtils.clamp(
    Math.round(runner.targetLane),
    0,
    LANE_COUNT - 1
  );
  const current = laneOpportunityScore(runner, currentLane);
  const traits = positioningTraits(runner);

  // Position changes now respond to real congestion instead of periodic
  // random weaving. Clear runners hold their line.
  if (current.forward >= 8.5) {
    runner.nextLaneDecision =
      runner.distance + traits.clearRecheckDistance;
    return;
  }

  const candidates = [currentLane - 1, currentLane + 1]
    .filter((lane) => lane >= 0 && lane < LANE_COUNT)
    .map((lane) => laneOpportunityScore(runner, lane))
    // Safety clearance is identical for A and the standard profiles.
    .filter((option) => option.rear >= 4.5)
    .sort((a, b) => b.score - a.score);

  const best = candidates[0];
  const meaningfulGain =
    best &&
    best.forward >= current.forward + traits.minForwardGain &&
    best.score >= current.score + traits.minScoreGain;

  if (meaningfulGain) {
    runner.lastLaneDecisionCurrentGap = current.forward;
    runner.lastLaneDecisionChosenGap = best.forward;
    runner.lastLaneDecisionChosenRear = best.rear;
    runner.lastLaneDecisionScoreGain = best.score - current.score;
    runner.targetLane = best.lane;
    runner.lane = best.lane;
    runner.laneChangeStartedAt = raceTime;
    runner.laneHoldUntil = raceTime + traits.holdSeconds;
    runner.laneDecisionCount += 1;
    runner.nextLaneDecision =
      runner.distance + traits.successRecheckDistance;
  } else {
    runner.nextLaneDecision = runner.distance + traits.retryDistance;
  }
}

function computeRunnerPressure(runner) {
  if (!SIMPLIFIED_RACE_PAGE || runner.finishTime !== null) return 0;
  if (AGENT_BALANCE_REVIEW_MODE && runner.id === 0) return 0;

  let strongest = 0;
  for (const other of runners) {
    if (other.id === runner.id || other.finishTime !== null) continue;

    const gap = other.distance - runner.distance;
    if (gap <= 0 || gap > 5.2) continue;

    const lateralGap = Math.abs(other.laneX - runner.laneX);
    if (lateralGap > LANE_WIDTH * 1.25) continue;

    const longitudinal = 1 - gap / 5.2;
    const lateral = 1 - lateralGap / (LANE_WIDTH * 1.25);
    strongest = Math.max(strongest, longitudinal * lateral);
  }

  return THREE.MathUtils.clamp(strongest, 0, 1);
}

function deriveCreatureState(runner) {
  if (runner.fatigue >= 0.68 || runner.stamina <= 0.30) return "TIRED";
  if (runner.fatigue >= 0.34 || runner.stamina <= 0.58) return "WORKING";
  if (runner.pressure >= 0.58) return "PRESSURED";
  return "FRESH";
}

function resolveAgentCommand(runner, dt) {
  const agent = runner.agent;
  if (!agent) return 1;

  if (agent.command !== "NEUTRAL" && raceTime >= agent.commandUntil) {
    agent.command = "NEUTRAL";
    agent.response = 0;
    agent.lastResult = "EXPIRED";
  }

  const command = agent.command;
  const creatureCompatibility =
    AGENT_COMPATIBILITY[runner.morph]?.[command] ?? 0;
  const agentIntent = agent.intent?.[command] ?? 1;
  const compat = THREE.MathUtils.clamp(
    creatureCompatibility * agentIntent,
    0,
    1.12
  );
  const staminaFactor = THREE.MathUtils.clamp(runner.stamina, 0, 1);
  const fatiguePenalty = THREE.MathUtils.clamp(1 - runner.fatigue * 0.72, 0.25, 1);
  const pressurePenalty =
    command === "PUSH"
      ? THREE.MathUtils.lerp(1, 0.62, runner.pressure)
      : command === "CONSERVE"
        ? THREE.MathUtils.lerp(1, 0.88, runner.pressure)
        : 1;
  const response = command === "NEUTRAL"
    ? 0
    : compat * staminaFactor * fatiguePenalty * pressurePenalty;
  agent.response = response;

  if (command === "PUSH" || command === "CONSERVE") {
    agent.compatResponseIntegral += response * dt;
    agent.compatResponseDuration += dt;
    if (command === "PUSH") {
      agent.compatPushResponseIntegral += response * dt;
      agent.compatPushResponseDuration += dt;
    } else {
      agent.compatConserveResponseIntegral += response * dt;
      agent.compatConserveResponseDuration += dt;
    }
  }

  const staminaDrainFit =
    RACE_COURSE_PROFILE.staminaDrainFit?.[runner.morph] ?? 1;
  const fatigueBuildFit =
    RACE_COURSE_PROFILE.fatigueBuildFit?.[runner.morph] ?? 1;
  const coursePaceFit =
    RACE_COURSE_PROFILE.morphPaceFit?.[runner.morph] ?? 1;
  const baseDrain = 0.0016 * staminaDrainFit;
  let staminaDrain = baseDrain;
  let fatigueDelta = 0.0012 * fatigueBuildFit;

  if (command === "PUSH") {
    staminaDrain += 0.0085 * Math.max(0.35, response);
    fatigueDelta +=
      0.0105 * Math.max(0.35, response) +
      0.0040 * runner.pressure;
    agent.lastResult = response >= 0.72 ? "STRONG" : response >= 0.46 ? "PARTIAL" : "WEAK";
  } else if (command === "CONSERVE") {
    staminaDrain *= 0.34;
    fatigueDelta = -(0.0100 + 0.0080 * Math.max(0.35, response));
    agent.lastResult = response >= 0.72 ? "SETTLED" : response >= 0.46 ? "PARTIAL" : "WEAK";
  } else {
    const exertionThreshold =
      runner.cfg.baseSpeed * coursePaceFit * 0.98;
    fatigueDelta =
      runner.speed > exertionThreshold
        ? 0.0018 * fatigueBuildFit
        : -0.0015;
  }

  const individualStaminaEfficiency =
    THREE.MathUtils.clamp(runner.staminaBias ?? 1, 0.85, 1.15);
  staminaDrain /= individualStaminaEfficiency;

  runner.stamina = THREE.MathUtils.clamp(runner.stamina - staminaDrain * dt, 0, 1);
  runner.fatigue = THREE.MathUtils.clamp(runner.fatigue + fatigueDelta * dt, 0, 1);
  runner.creatureState = deriveCreatureState(runner);

  let commandFactor = 1;
  if (command === "PUSH") {
    commandFactor = 1 + 0.035 * response;
  } else if (command === "CONSERVE") {
    commandFactor = 1 - 0.025 * response;
  }
  agent.commandFactor = commandFactor;
  return commandFactor;
}

function agentFeedbackTone(result) {
  if (["STRONG", "SETTLED"].includes(result)) return "positive";
  if (result === "PARTIAL") return "partial";
  if (result === "WEAK") return "weak";
  return "neutral";
}

function showAgentFeedback(runner, command) {
  if (!SIMPLIFIED_RACE_PAGE || !agentFeedbackEl || !runner?.agent) return;

  agentFeedbackRunner = runner.id;
  agentFeedbackCommand = command;
  agentFeedbackUntil = raceTime + (command === "CLEAR" ? 1.6 : AGENT_FEEDBACK_HOLD);
  agentFeedbackEl.classList.remove("hidden");
  agentFeedbackEl.dataset.tone = "neutral";

  if (agentFeedbackMetaEl) {
    const agentIdentity = runner.agent.entityId || runner.agent.id;
    agentFeedbackMetaEl.textContent =
      `${agentIdentity} → ${runner.name}`;
  }
  if (agentFeedbackCommandEl) agentFeedbackCommandEl.textContent = command;
  if (agentFeedbackResultEl) {
    agentFeedbackResultEl.textContent = command === "CLEAR" ? "CLEARED" : "PENDING";
  }

  canvas.dataset.agentFeedbackVisible = "1";
  canvas.dataset.agentFeedbackRunner = String(runner.id);
  canvas.dataset.agentFeedbackCommand = command;
  canvas.dataset.agentFeedbackResult = command === "CLEAR" ? "CLEARED" : "PENDING";
}

function updateAgentFeedback() {
  if (!SIMPLIFIED_RACE_PAGE || !agentFeedbackEl) return;

  if (agentFeedbackRunner < 0 || raceTime >= agentFeedbackUntil || finished) {
    agentFeedbackEl.classList.add("hidden");
    canvas.dataset.agentFeedbackVisible = "0";
    return;
  }

  const runner = runners[agentFeedbackRunner];
  if (!runner?.agent) return;

  const result =
    agentFeedbackCommand === "CLEAR"
      ? "CLEARED"
      : runner.agent.lastResult === "NEUTRAL"
        ? "PENDING"
        : runner.agent.lastResult;

  agentFeedbackEl.dataset.tone = agentFeedbackTone(result);
  if (agentFeedbackResultEl) agentFeedbackResultEl.textContent = result;
  canvas.dataset.agentFeedbackResult = result;
}

function issueAgentCommand(runner, command, source = "MANUAL") {
  if (!runner?.agent || !["PUSH", "CONSERVE", "CLEAR"].includes(command)) return;

  runner.agent.lastCommandSource = source;
  if (source === "AUTO") {
    runner.agent.autoCommandCount += 1;
    if (command === "PUSH") runner.agent.autoPushCount += 1;
    if (command === "CONSERVE") runner.agent.autoConserveCount += 1;
    runner.agent.autoHistory.push({
      t: Number(raceTime.toFixed(2)),
      command
    });
    if (runner.agent.autoHistory.length > 16) runner.agent.autoHistory.shift();
  }

  if (command === "CLEAR") {
    runner.agent.command = "NEUTRAL";
    runner.agent.commandIssuedAt = raceTime;
    runner.agent.commandUntil = raceTime;
    runner.agent.response = 0;
    runner.agent.lastResult = "CLEARED";
  } else {
    runner.agent.command = command;
    runner.agent.commandIssuedAt = raceTime;
    runner.agent.commandUntil = raceTime + AGENT_COMMAND_DURATION;
    runner.agent.lastResult = "PENDING";
  }

  canvas.dataset.agentCommand = runner.agent.command;
  canvas.dataset.agentRunnerId = String(runner.id);
  canvas.dataset.agentCommandUntil = runner.agent.commandUntil.toFixed(3);
  showAgentFeedback(runner, command);
}

function chooseEntryAgentAutoCommand(runner) {
  const progress = THREE.MathUtils.clamp(
    Math.max(0, runner.distance) / RACE_DISTANCE,
    0,
    1
  );
  const strategy = runner.agent?.strategy || "BALANCED";

  const version = runner.agent?.version || 1;

  if (strategy === "ATTACK") {
    if (version >= 2) {
      if (runner.fatigue >= 0.46 || runner.stamina <= 0.38) return "CONSERVE";
      if (progress < 0.16) return "PUSH";
      if (progress >= 0.64) return "PUSH";
      if (runner.pressure >= 0.66 && runner.stamina >= 0.55) return "PUSH";
      return "NEUTRAL";
    }

    if (runner.fatigue >= 0.58 || runner.stamina <= 0.30) return "CONSERVE";
    if (progress < 0.18) return "PUSH";
    if (progress >= 0.58) return "PUSH";
    if (runner.pressure >= 0.62 && runner.stamina >= 0.50) return "PUSH";
    return "NEUTRAL";
  }

  if (strategy === "CONTROL") {
    if (version >= 2) {
      if (progress < 0.52) return "CONSERVE";
      if (runner.fatigue >= 0.38 || runner.stamina <= 0.44) return "CONSERVE";
      if (progress >= 0.80 && runner.stamina >= 0.42) return "PUSH";
      return "NEUTRAL";
    }

    if (progress < 0.58) return "CONSERVE";
    if (runner.fatigue >= 0.42 || runner.stamina <= 0.42) return "CONSERVE";
    if (progress >= 0.84 && runner.stamina >= 0.40) return "PUSH";
    return "NEUTRAL";
  }

  if (version >= 2) {
    if (runner.fatigue >= 0.45 || runner.stamina <= 0.42) return "CONSERVE";
    if (progress < 0.18) return "CONSERVE";
    if (runner.pressure >= 0.68 && runner.stamina >= 0.58) return "PUSH";
    if (progress >= 0.72 && runner.stamina >= 0.44) return "PUSH";
    return "NEUTRAL";
  }

  if (runner.fatigue >= 0.48 || runner.stamina <= 0.40) return "CONSERVE";
  if (progress < 0.22) return "CONSERVE";
  if (progress >= 0.76 && runner.stamina >= 0.42) return "PUSH";
  return "NEUTRAL";
}

function syncAgentAutoUi() {
  if (agentAutoButton) {
    agentAutoButton.textContent = agentAutoEnabled ? "AUTO ON" : "AUTO OFF";
    agentAutoButton.classList.toggle("active", agentAutoEnabled);
    agentAutoButton.setAttribute("aria-pressed", agentAutoEnabled ? "true" : "false");
  }
  if (agentTargetSelect) {
    agentTargetSelect.disabled = agentAutoEnabled;
  }
  canvas.dataset.entryAgentAuto = agentAutoEnabled ? "1" : "0";
}

function setAgentAutoEnabled(enabled) {
  agentAutoEnabled = Boolean(enabled);
  const entryRunner = runners[ENTRY_RUNNER_ID];
  if (entryRunner?.agent) {
    entryRunner.agent.autoNextDecisionAt = raceTime;
  }
  if (agentAutoEnabled) {
    agentTargetRunner = ENTRY_RUNNER_ID;
    if (agentTargetSelect) agentTargetSelect.value = String(ENTRY_RUNNER_ID);
  }
  syncAgentAutoUi();
}

function updateEntryAgentAutomation(runner) {
  if (
    !agentAutoEnabled ||
    runner.id !== ENTRY_RUNNER_ID ||
    !raceStarted ||
    finished ||
    runner.finishTime !== null
  ) {
    return;
  }

  const agent = runner.agent;
  if (!agent || raceTime < agent.autoNextDecisionAt) return;
  agent.autoNextDecisionAt = raceTime + 0.75;

  const desired = chooseEntryAgentAutoCommand(runner);
  const active = agent.command;

  if (desired === "NEUTRAL") {
    if (active !== "NEUTRAL") {
      issueAgentCommand(runner, "CLEAR", "AUTO");
    }
    return;
  }

  if (active !== desired) {
    issueAgentCommand(runner, desired, "AUTO");
  }
}

function updateRunner(runner, dt) {
  const cfg = runner.cfg;
  updateEntryAgentAutomation(runner);
  runner.pressure = computeRunnerPressure(runner);
  runner.creatureState = deriveCreatureState(runner);
  const progress = THREE.MathUtils.clamp(runner.distance / RACE_DISTANCE, 0, 1);

  const launch = THREE.MathUtils.smoothstep(raceTime, 0, 4.8);
  let phaseBoost = 1;

  if (runner.morph === "S") {
    phaseBoost = progress < 0.30 ? 1.045 : progress > 0.78 ? 0.99 : 1.015;
  } else if (runner.morph === "P") {
    phaseBoost = progress < 0.20 ? 1.055 : progress > 0.78 ? 0.985 : 1.0;
  } else if (runner.morph === "E") {
    phaseBoost = progress < 0.25 ? 0.985 : progress > 0.68 ? 1.035 : 1.01;
  } else if (runner.morph === "A") {
    phaseBoost = 1.0 + Math.sin(progress * Math.PI * 5 + runner.phaseBias) * 0.009;
  }

  const agentSpeedFactor = resolveAgentCommand(runner, dt);
  const fatigueSpeedFactor = 1 - runner.fatigue * 0.08;
  const trafficSpeedFactor = computeTrafficSpeedFactor(runner);
  const coursePaceFit =
    SIMPLIFIED_RACE_PAGE
      ? RACE_COURSE_PROFILE.morphPaceFit[runner.morph] ?? 1
      : 1;
  runner.agent.fatigueFactor = fatigueSpeedFactor;
  runner.agent.effectiveFactor =
    agentSpeedFactor * fatigueSpeedFactor * trafficSpeedFactor;
  runner.targetSpeed =
    runner.finishTime === null
      ? cfg.baseSpeed *
        runner.speedBias *
        phaseBoost *
        coursePaceFit *
        launch *
        agentSpeedFactor *
        fatigueSpeedFactor *
        trafficSpeedFactor
      : 0;
  const accelRate = cfg.accel * (runner.targetSpeed >= runner.speed ? 1 : 0.62);
  runner.speed = THREE.MathUtils.damp(runner.speed, runner.targetSpeed, accelRate, dt);

  const previousDistance = runner.distance;
  if (!finished) runner.distance += runner.speed * dt;

  if (
    runner.finishTime === null &&
    previousDistance < RACE_DISTANCE &&
    runner.distance >= RACE_DISTANCE
  ) {
    const segmentDistance = Math.max(runner.distance - previousDistance, 0.0001);
    const crossingFraction = THREE.MathUtils.clamp(
      (RACE_DISTANCE - previousDistance) / segmentDistance,
      0,
      1
    );
    runner.finishTime = Math.max(0, raceTime - dt + dt * crossingFraction);
  }

  if (runner.finishTime !== null) {
    runner.distance = Math.min(runner.distance, RACE_DISTANCE + 8.0);
  }

  maybeChangeLane(runner);

  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "A" && runner.morph === "A") {
    const reviewLane = Math.sin(raceTime * 0.92) >= 0 ? 5 : 3;
    runner.targetLane = reviewLane;
    runner.lane = reviewLane;
  }

  const targetX = laneToX(runner.targetLane) + startMergeOffset(runner);
  const oldX = runner.laneX;
  runner.laneX = THREE.MathUtils.damp(runner.laneX, targetX, runner.morph === "A" ? 2.7 : 2.05, dt);
  const lateralVelocity = (runner.laneX - oldX) / Math.max(dt, 0.001);

  runner.group.position.x = runner.laneX;
  runner.group.position.z = runner.distance;
  if (runner.raceProxy) {
    runner.raceProxy.position.x = runner.laneX;
    runner.raceProxy.position.z = runner.distance;
  }

  if (runner.morph === "S" || runner.morph === "P" || runner.morph === "E" || runner.morph === "A") {
    const speedRatio = THREE.MathUtils.clamp(runner.speed / Math.max(cfg.baseSpeed, 1), 0, 1.2);
    const gait =
      runner.morph === "S"
        ? S_GAIT
        : runner.morph === "P"
          ? P_GAIT
          : runner.morph === "E"
            ? E_GAIT
            : A_GAIT;
    const strideLength = THREE.MathUtils.lerp(
      gait.minStrideWorld,
      gait.maxStrideWorld,
      THREE.MathUtils.smoothstep(speedRatio, 0.18, 1.0)
    );
    runner.group.userData.strideLength = strideLength;
    runner.group.userData.phase +=
      dt * (runner.speed / Math.max(strideLength, 0.01)) * TAU;
  } else {
    const phaseRate = 4.2 * cfg.cadence * (0.25 + runner.speed / Math.max(cfg.baseSpeed, 1));
    runner.group.userData.phase += dt * phaseRate;
  }
  if (SIMPLIFIED_RACE_PAGE) {
    // Race physics, lane motion and gait phase still advance at fixed 60 Hz.
    // Expensive articulated IK/body/head/tail transforms are deferred until
    // the actual render frame, so catch-up simulation never solves poses that
    // cannot be seen.
    runner.renderLateralVelocity = lateralVelocity;
  } else {
    updateCreaturePose(runner, lateralVelocity, dt);
  }
}

function wrap01(value) {
  return ((value % 1) + 1) % 1;
}

function solveSprintLeg(leg, targetY, targetZ, footPitch, turnLean) {
  const l1 = leg.upperLen;
  const l2 = leg.lowerLen + leg.cannonLen;
  const rawDistance = Math.hypot(targetY, targetZ);
  const distance = THREE.MathUtils.clamp(
    rawDistance,
    Math.abs(l1 - l2) + 0.04,
    l1 + l2 - 0.025
  );
  leg.ikClamped = Math.abs(rawDistance - distance) > 0.002;

  const direction = Math.atan2(-targetZ, -targetY);
  const hipCos = THREE.MathUtils.clamp(
    (l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance),
    -1,
    1
  );
  const kneeCos = THREE.MathUtils.clamp(
    (l1 * l1 + l2 * l2 - distance * distance) / (2 * l1 * l2),
    -1,
    1
  );

  const hipOffset = Math.acos(hipCos);
  const kneeBend = Math.PI - Math.acos(kneeCos);
  const bendSign = leg.fore ? 1 : -1;

  leg.hip.rotation.x = direction + hipOffset * bendSign;
  leg.knee.rotation.x = -kneeBend * bendSign;

  // Forelimbs fold through an elbow/wrist-like chain; hind limbs use an
  // opposite stifle/hock solution so the two families do not look cloned.
  leg.ankle.rotation.x =
    leg.fore
      ? 0.08 + kneeBend * 0.13
      : -0.10 - kneeBend * 0.16;

  leg.foot.rotation.x =
    footPitch -
    leg.hip.rotation.x -
    leg.knee.rotation.x -
    leg.ankle.rotation.x;
  leg.hip.rotation.z = leg.side * turnLean * 0.22;
}

function updateSprintPose(runner, lateralVelocity, dt) {
  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / cfg.baseSpeed, 0, 1.18);
  const phase = ud.phase + runner.phaseBias;
  const cycle = wrap01(phase / TAU);
  const strideLength =
    ud.strideLength ||
    THREE.MathUtils.lerp(S_GAIT.minStrideWorld, S_GAIT.maxStrideWorld, speedRatio);

  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);
  ud.accelLean = THREE.MathUtils.damp(ud.accelLean, accelError * 1.45, 8.5, dt);
  ud.turnLean = THREE.MathUtils.damp(
    ud.turnLean,
    THREE.MathUtils.clamp(-lateralVelocity * cfg.laneLean * 0.16, -0.22, 0.22),
    10.0,
    dt
  );

  // Gallop cycle: rear drive -> fore catch -> compression -> suspension.
  const rearDrive = Math.max(0, Math.sin((cycle - 0.02) * TAU));
  const foreCatch = Math.max(0, Math.sin((cycle - 0.50) * TAU));
  const suspension = Math.pow(Math.max(0, -Math.sin((cycle - 0.08) * TAU)), 1.35);
  const load = Math.max(rearDrive, foreCatch);
  const spineWave = Math.sin((cycle - 0.12) * TAU);
  const spineExtend = 0.5 + 0.5 * spineWave;

  const baseY = INSPECT_MODE && !MOTION_REVIEW_MODE ? S_GAIT.reviewBaseY : S_GAIT.baseY;
  ud.bodyMaster.position.y =
    baseY +
    suspension * 0.155 * speedRatio -
    load * 0.060 * speedRatio;

  // Longitudinal body deformation is essential: the runner must not read as
  // a rigid hull with four animated sticks.
  const longStretch = (spineExtend - 0.5) * 0.34 * speedRatio;
  const verticalCompression = load * 0.070 * speedRatio;

  ud.chestPivot.position.z = S_GAIT.chestBaseZ + longStretch * 0.46;
  ud.pelvisPivot.position.z = S_GAIT.pelvisBaseZ - longStretch * 0.62;
  ud.chestPivot.position.y = S_GAIT.chestBaseY - verticalCompression * 0.58;
  ud.pelvisPivot.position.y = S_GAIT.pelvisBaseY - verticalCompression * 0.42;

  const bodyMidZ = (ud.chestPivot.position.z + ud.pelvisPivot.position.z) * 0.5;
  ud.waist.position.z = bodyMidZ;
  ud.waist.scale.y = 1 + Math.abs(longStretch) * 1.45;
  ud.keel.position.z = bodyMidZ;
  ud.keel.scale.z = 1 + Math.abs(longStretch) * 0.52;

  const contactPitch =
    -rearDrive * 0.030 +
    foreCatch * 0.042 -
    suspension * 0.018;

  ud.bodyMaster.rotation.x =
    -0.082 * speedRatio -
    ud.accelLean * 0.11 +
    contactPitch;
  ud.bodyMaster.rotation.z = ud.turnLean;

  ud.chestPivot.rotation.x =
    -spineWave * 0.125 * speedRatio -
    foreCatch * 0.050 +
    suspension * 0.024;
  ud.pelvisPivot.rotation.x =
    spineWave * 0.165 * speedRatio +
    rearDrive * 0.060 -
    suspension * 0.028;
  ud.chestPivot.rotation.y = -Math.sin(phase * 0.5) * 0.016 * speedRatio;
  ud.pelvisPivot.rotation.y = Math.sin(phase * 0.5) * 0.024 * speedRatio;

  // Root travel lets the shoulder and hip participate in the stride instead
  // of forcing the knee/ankle chain to create all apparent motion.
  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const strideRoot = Math.sin(localCycle * TAU);
    const liftRoot = Math.max(0, -Math.sin(localCycle * TAU));

    leg.hip.position.z =
      (leg.fore ? 0.26 : -0.25) +
      strideRoot * (leg.fore ? 0.095 : 0.120) * speedRatio;
    leg.hip.position.y =
      (leg.fore ? -0.12 : -0.10) +
      liftRoot * 0.035 * speedRatio -
      load * 0.012;
  });

  const stanceDuration = S_GAIT.stance;
  const stanceSweep = strideLength * stanceDuration;
  const halfSweep = stanceSweep * 0.5;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const fore = leg.fore;
    const nominalReach = fore ? 1.43 : 1.40;

    let targetZ;
    let targetY;
    let footPitch;

    if (localCycle < stanceDuration) {
      const u = localCycle / stanceDuration;
      // Keep the world-space foot stationary: runner root travel is linear,
      // so stance sweep must remain linear too. Shape loading vertically instead.
      targetZ = THREE.MathUtils.lerp(halfSweep, -halfSweep, u);

      // Catch compresses, mid-stance stabilizes, toe-off extends.
      const compression = Math.sin(u * Math.PI);
      targetY =
        -nominalReach +
        compression * 0.016 -
        load * 0.010;
      footPitch = THREE.MathUtils.lerp(-0.055, 0.115, u);

      const worldStridePoint = runner.distance + targetZ;
      if (!leg.stanceActive) {
        leg.stanceActive = true;
        leg.stanceAnchor = worldStridePoint;
      }
      const slip = Math.abs(worldStridePoint - leg.stanceAnchor);
      ud.maxStanceSlip = Math.max(ud.maxStanceSlip || 0, slip);
    } else {
      leg.stanceActive = false;
      const u = (localCycle - stanceDuration) / (1 - stanceDuration);

      // Recovery is intentionally asymmetric:
      // fold fast after toe-off, stay compact, then extend before touchdown.
      const advance = u < 0.58
        ? 0.5 * Math.pow(u / 0.58, 1.55)
        : 0.5 + 0.5 * (1 - Math.pow(1 - (u - 0.58) / 0.42, 2.2));
      const liftShape = Math.pow(Math.sin(u * Math.PI), 1.10);
      const earlyFold = Math.pow(
        Math.max(0, Math.sin(Math.min(1, u / 0.42) * Math.PI)),
        1.18
      );
      const lateExtend = Math.pow(
        THREE.MathUtils.clamp((u - 0.68) / 0.32, 0, 1),
        1.65
      );

      targetZ = THREE.MathUtils.lerp(-halfSweep, halfSweep, advance);
      targetY =
        -nominalReach +
        liftShape * S_GAIT.swingLift +
        earlyFold * (fore ? 0.070 : 0.095) -
        lateExtend * 0.035;
      footPitch =
        -0.23 * liftShape +
        THREE.MathUtils.lerp(0.06, -0.04, Math.min(1, u / 0.92));
    }

    solveSprintLeg(leg, targetY, targetZ, footPitch, ud.turnLean);
  });

  // Damped stabilization. Neck absorbs torso motion; head remains calmer.
  const neckTarget =
    -0.040 -
    ud.chestPivot.rotation.x * 0.30 +
    suspension * 0.012;
  ud.neckLag = THREE.MathUtils.damp(
    ud.neckLag ?? neckTarget,
    neckTarget,
    9.0,
    dt
  );
  ud.neckPivot.rotation.x = ud.neckLag;

  const headTarget =
    -ud.neckLag * 0.46 -
    ud.bodyMaster.rotation.x * 0.16 -
    foreCatch * 0.008;
  ud.headLag = THREE.MathUtils.damp(
    ud.headLag ?? headTarget,
    headTarget,
    12.5,
    dt
  );
  ud.headPivot.rotation.x = ud.headLag;
  ud.headPivot.rotation.z = -ud.turnLean * 0.48;

  // Tail uses per-segment damped targets, with slower response toward the tip.
  ud.tailSegments.forEach((joint, i) => {
    const pitchTarget =
      0.035 +
      ud.pelvisPivot.rotation.x * (0.24 + i * 0.09) -
      suspension * (0.018 + i * 0.007);
    const yawTarget =
      -ud.turnLean * (0.52 + i * 0.18) +
      Math.sin(phase * 0.45 - i * 0.42) * (0.022 + i * 0.010) * speedRatio;

    const pitchRate = 10.5 - i * 1.4;
    const yawRate = 9.5 - i * 1.2;
    ud.tailPitchState[i] = THREE.MathUtils.damp(
      ud.tailPitchState[i] ?? pitchTarget,
      pitchTarget,
      Math.max(4.5, pitchRate),
      dt
    );
    ud.tailYawState[i] = THREE.MathUtils.damp(
      ud.tailYawState[i] ?? yawTarget,
      yawTarget,
      Math.max(4.0, yawRate),
      dt
    );

    joint.rotation.x = ud.tailPitchState[i];
    joint.rotation.y = ud.tailYawState[i];
  });

  if (MOTION_REVIEW_MODE) {
    const legs = Object.values(ud.legs);
    canvas.dataset.ikClamped = legs.some((leg) => leg.ikClamped) ? "1" : "0";
    canvas.dataset.maxStanceSlip = String(ud.maxStanceSlip || 0);
    const bodyStretch =
      Math.abs(ud.chestPivot.position.z - S_GAIT.chestBaseZ) +
      Math.abs(ud.pelvisPivot.position.z - S_GAIT.pelvisBaseZ);
    ud.maxBodyStretch = Math.max(ud.maxBodyStretch || 0, bodyStretch);
    canvas.dataset.maxBodyStretch = String(ud.maxBodyStretch);
  }
}

function updatePowerPose(runner, lateralVelocity, dt) {
  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / cfg.baseSpeed, 0, 1.15);
  const phase = ud.phase + runner.phaseBias;
  const cycle = wrap01(phase / TAU);
  const strideLength =
    ud.strideLength ||
    THREE.MathUtils.lerp(P_GAIT.minStrideWorld, P_GAIT.maxStrideWorld, speedRatio);

  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);
  ud.accelLean = THREE.MathUtils.damp(ud.accelLean ?? 0, accelError * 1.25, 7.5, dt);
  ud.turnLean = THREE.MathUtils.damp(
    ud.turnLean ?? 0,
    THREE.MathUtils.clamp(-lateralVelocity * cfg.laneLean * 0.13, -0.16, 0.16),
    8.5,
    dt
  );

  // P is a force gait: longer load and push, less airborne rebound than S.
  const rearLoad = Math.max(0, Math.sin((cycle - 0.00) * TAU));
  const foreLoad = Math.max(0, Math.sin((cycle - 0.48) * TAU));
  const load = Math.max(rearLoad, foreLoad);
  const drive = Math.pow(Math.max(0, Math.sin((cycle - 0.11) * TAU)), 1.15);
  const suspension = Math.pow(Math.max(0, -Math.sin((cycle - 0.08) * TAU)), 1.6);
  const spineWave = Math.sin((cycle - 0.10) * TAU);

  ud.bodyMaster.position.y =
    P_GAIT.baseY +
    suspension * 0.070 * speedRatio -
    load * 0.082 * speedRatio;

  const longStretch = spineWave * 0.105 * speedRatio;
  const compression = load * 0.095 * speedRatio;

  ud.chestPivot.position.z = P_GAIT.chestBaseZ + longStretch * 0.38;
  ud.pelvisPivot.position.z = P_GAIT.pelvisBaseZ - longStretch * 0.52;
  ud.chestPivot.position.y = P_GAIT.chestBaseY - compression * 0.64;
  ud.pelvisPivot.position.y = P_GAIT.pelvisBaseY - compression * 0.46;

  const bodyMidZ = (ud.chestPivot.position.z + ud.pelvisPivot.position.z) * 0.5;
  if (ud.waist) {
    ud.waist.position.z = bodyMidZ;
    ud.waist.scale.y = 1 + Math.abs(longStretch) * 1.05;
  }
  if (ud.keel) {
    ud.keel.position.z = bodyMidZ;
    ud.keel.scale.z = 1 + Math.abs(longStretch) * 0.34;
  }

  ud.bodyMaster.rotation.x =
    -0.055 * speedRatio -
    ud.accelLean * 0.11 -
    rearLoad * 0.038 +
    foreLoad * 0.050;
  ud.bodyMaster.rotation.z = ud.turnLean;

  ud.chestPivot.rotation.x =
    -spineWave * 0.082 * speedRatio -
    foreLoad * 0.060 +
    drive * 0.018;
  ud.pelvisPivot.rotation.x =
    spineWave * 0.105 * speedRatio +
    rearLoad * 0.075 -
    suspension * 0.018;
  ud.chestPivot.rotation.y = -Math.sin(phase * 0.5) * 0.012 * speedRatio;
  ud.pelvisPivot.rotation.y = Math.sin(phase * 0.5) * 0.018 * speedRatio;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const strideRoot = Math.sin(localCycle * TAU);
    const liftRoot = Math.max(0, -Math.sin(localCycle * TAU));
    leg.hip.position.z =
      (leg.fore ? 0.28 : -0.27) +
      strideRoot * (leg.fore ? 0.070 : 0.090) * speedRatio;
    leg.hip.position.y =
      (leg.fore ? -0.14 : -0.12) +
      liftRoot * 0.022 * speedRatio -
      load * 0.018;
  });

  const stanceDuration = P_GAIT.stance;
  const stanceSweep = strideLength * stanceDuration;
  const halfSweep = stanceSweep * 0.5;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const nominalReach = leg.fore ? 1.34 : 1.35;

    let targetZ;
    let targetY;
    let footPitch;

    if (localCycle < stanceDuration) {
      const u = localCycle / stanceDuration;
      targetZ = THREE.MathUtils.lerp(halfSweep, -halfSweep, u);

      // Stronger compression around mid-stance, then a deliberate toe-off.
      const compressionShape = Math.sin(u * Math.PI);
      targetY =
        -nominalReach +
        compressionShape * 0.020 -
        load * 0.016;
      footPitch = THREE.MathUtils.lerp(-0.045, 0.145, u);

      const worldStridePoint = runner.distance + targetZ;
      if (!leg.stanceActive) {
        leg.stanceActive = true;
        leg.stanceAnchor = worldStridePoint;
      }
      const slip = Math.abs(worldStridePoint - leg.stanceAnchor);
      ud.maxStanceSlip = Math.max(ud.maxStanceSlip || 0, slip);
    } else {
      leg.stanceActive = false;
      const u = (localCycle - stanceDuration) / (1 - stanceDuration);

      const advance = u < 0.52
        ? 0.5 * Math.pow(u / 0.52, 1.35)
        : 0.5 + 0.5 * (1 - Math.pow(1 - (u - 0.52) / 0.48, 1.85));
      const liftShape = Math.pow(Math.sin(u * Math.PI), 1.18);
      const fold = Math.pow(
        Math.max(0, Math.sin(Math.min(1, u / 0.46) * Math.PI)),
        1.12
      );

      targetZ = THREE.MathUtils.lerp(-halfSweep, halfSweep, advance);
      targetY =
        -nominalReach +
        liftShape * P_GAIT.swingLift +
        fold * (leg.fore ? 0.045 : 0.060);
      footPitch =
        -0.15 * liftShape +
        THREE.MathUtils.lerp(0.05, -0.02, Math.min(1, u / 0.92));
    }

    solveSprintLeg(leg, targetY, targetZ, footPitch, ud.turnLean);
  });

  // Heavy head: neck absorbs load, but does not bob like the torso.
  const neckTarget =
    -0.026 -
    ud.chestPivot.rotation.x * 0.22 +
    foreLoad * 0.010;
  ud.neckLag = THREE.MathUtils.damp(
    ud.neckLag ?? neckTarget,
    neckTarget,
    7.2,
    dt
  );
  ud.neckPivot.rotation.x = ud.neckLag;

  const headTarget =
    -ud.neckLag * 0.38 -
    ud.bodyMaster.rotation.x * 0.12;
  ud.headLag = THREE.MathUtils.damp(
    ud.headLag ?? headTarget,
    headTarget,
    10.0,
    dt
  );
  ud.headPivot.rotation.x = ud.headLag;
  ud.headPivot.rotation.z = -ud.turnLean * 0.40;

  ud.tailSegments.forEach((joint, i) => {
    const pitchTarget =
      0.018 +
      ud.pelvisPivot.rotation.x * (0.16 + i * 0.05) -
      suspension * (0.010 + i * 0.004);
    const yawTarget =
      -ud.turnLean * (0.46 + i * 0.14) +
      Math.sin(phase * 0.34 - i * 0.46) * (0.010 + i * 0.005) * speedRatio;

    ud.tailPitchState[i] = THREE.MathUtils.damp(
      ud.tailPitchState[i] ?? pitchTarget,
      pitchTarget,
      Math.max(3.6, 7.2 - i * 1.0),
      dt
    );
    ud.tailYawState[i] = THREE.MathUtils.damp(
      ud.tailYawState[i] ?? yawTarget,
      yawTarget,
      Math.max(3.4, 6.8 - i * 0.9),
      dt
    );
    joint.rotation.x = ud.tailPitchState[i];
    joint.rotation.y = ud.tailYawState[i];
  });

  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "P") {
    const legs = Object.values(ud.legs);
    canvas.dataset.pIkClamped = legs.some((leg) => leg.ikClamped) ? "1" : "0";
    canvas.dataset.pMaxStanceSlip = String(ud.maxStanceSlip || 0);
    const bodyLoad =
      Math.abs(ud.chestPivot.position.y - P_GAIT.chestBaseY) +
      Math.abs(ud.pelvisPivot.position.y - P_GAIT.pelvisBaseY);
    ud.maxBodyLoad = Math.max(ud.maxBodyLoad || 0, bodyLoad);
    canvas.dataset.pMaxBodyLoad = String(ud.maxBodyLoad);
  }
}

function updateEndurePose(runner, lateralVelocity, dt) {
  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / cfg.baseSpeed, 0, 1.16);
  const phase = ud.phase + runner.phaseBias;
  const cycle = wrap01(phase / TAU);
  const strideLength =
    ud.strideLength ||
    THREE.MathUtils.lerp(E_GAIT.minStrideWorld, E_GAIT.maxStrideWorld, speedRatio);

  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);
  ud.accelLean = THREE.MathUtils.damp(ud.accelLean ?? 0, accelError * 1.05, 8.0, dt);
  ud.turnLean = THREE.MathUtils.damp(
    ud.turnLean ?? 0,
    THREE.MathUtils.clamp(-lateralVelocity * cfg.laneLean * 0.14, -0.15, 0.15),
    9.0,
    dt
  );

  // E keeps energy in forward travel: low vertical excursion and an even load cycle.
  const rearLoad = Math.max(0, Math.sin((cycle - 0.02) * TAU));
  const foreLoad = Math.max(0, Math.sin((cycle - 0.50) * TAU));
  const load = Math.max(rearLoad, foreLoad);
  const suspension = Math.pow(Math.max(0, -Math.sin((cycle - 0.08) * TAU)), 1.55);
  const spineWave = Math.sin((cycle - 0.11) * TAU);

  const bodyY =
    E_GAIT.baseY +
    suspension * 0.062 * speedRatio -
    load * 0.032 * speedRatio;
  ud.bodyMaster.position.y = bodyY;

  const longStretch = spineWave * 0.090 * speedRatio;
  const compression = load * 0.038 * speedRatio;

  ud.chestPivot.position.z = E_GAIT.chestBaseZ + longStretch * 0.42;
  ud.pelvisPivot.position.z = E_GAIT.pelvisBaseZ - longStretch * 0.48;
  ud.chestPivot.position.y = E_GAIT.chestBaseY - compression * 0.54;
  ud.pelvisPivot.position.y = E_GAIT.pelvisBaseY - compression * 0.38;

  const bodyMidZ = (ud.chestPivot.position.z + ud.pelvisPivot.position.z) * 0.5;
  ud.waist.position.z = bodyMidZ;
  ud.waist.scale.y = 1 + Math.abs(longStretch) * 0.62;
  ud.keel.position.z = bodyMidZ;
  ud.keel.scale.z = 1 + Math.abs(longStretch) * 0.20;

  ud.bodyMaster.rotation.x =
    -0.046 * speedRatio -
    ud.accelLean * 0.085 -
    rearLoad * 0.018 +
    foreLoad * 0.024;
  ud.bodyMaster.rotation.z = ud.turnLean;

  ud.chestPivot.rotation.x =
    -spineWave * 0.052 * speedRatio -
    foreLoad * 0.022 +
    suspension * 0.010;
  ud.pelvisPivot.rotation.x =
    spineWave * 0.064 * speedRatio +
    rearLoad * 0.026 -
    suspension * 0.010;
  ud.chestPivot.rotation.y = -Math.sin(phase * 0.5) * 0.009 * speedRatio;
  ud.pelvisPivot.rotation.y = Math.sin(phase * 0.5) * 0.012 * speedRatio;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const strideRoot = Math.sin(localCycle * TAU);
    const liftRoot = Math.max(0, -Math.sin(localCycle * TAU));
    leg.hip.position.z =
      (leg.fore ? 0.30 : -0.28) +
      strideRoot * (leg.fore ? 0.060 : 0.072) * speedRatio;
    leg.hip.position.y =
      (leg.fore ? -0.10 : -0.09) +
      liftRoot * 0.018 * speedRatio -
      load * 0.008;
  });

  const stanceDuration = E_GAIT.stance;
  const stanceSweep = strideLength * stanceDuration;
  const halfSweep = stanceSweep * 0.5;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const nominalReach = leg.fore ? 1.48 : 1.50;

    let targetZ;
    let targetY;
    let footPitch;

    if (localCycle < stanceDuration) {
      const u = localCycle / stanceDuration;
      targetZ = THREE.MathUtils.lerp(halfSweep, -halfSweep, u);

      const compressionShape = Math.sin(u * Math.PI);
      targetY =
        -nominalReach +
        compressionShape * 0.010 -
        load * 0.007;
      footPitch = THREE.MathUtils.lerp(-0.040, 0.095, u);

      const worldStridePoint = runner.distance + targetZ;
      if (!leg.stanceActive) {
        leg.stanceActive = true;
        leg.stanceAnchor = worldStridePoint;
      }
      const slip = Math.abs(worldStridePoint - leg.stanceAnchor);
      ud.maxStanceSlip = Math.max(ud.maxStanceSlip || 0, slip);
    } else {
      leg.stanceActive = false;
      const u = (localCycle - stanceDuration) / (1 - stanceDuration);

      // Smooth compact recovery with no violent fold / extension.
      const advance = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const liftShape = Math.pow(Math.sin(u * Math.PI), 1.18);
      const settle = Math.pow(
        THREE.MathUtils.clamp((u - 0.72) / 0.28, 0, 1),
        1.5
      );

      targetZ = THREE.MathUtils.lerp(-halfSweep, halfSweep, advance);
      targetY =
        -nominalReach +
        liftShape * E_GAIT.swingLift -
        settle * 0.018;
      footPitch =
        -0.145 * liftShape +
        THREE.MathUtils.lerp(0.045, -0.025, Math.min(1, u / 0.94));
    }

    solveSprintLeg(leg, targetY, targetZ, footPitch, ud.turnLean);
  });

  const neckTarget =
    -0.026 -
    ud.chestPivot.rotation.x * 0.20 +
    suspension * 0.005;
  ud.neckLag = THREE.MathUtils.damp(
    ud.neckLag ?? neckTarget,
    neckTarget,
    10.0,
    dt
  );
  ud.neckPivot.rotation.x = ud.neckLag;

  const headTarget =
    -ud.neckLag * 0.42 -
    ud.bodyMaster.rotation.x * 0.10;
  ud.headLag = THREE.MathUtils.damp(
    ud.headLag ?? headTarget,
    headTarget,
    13.0,
    dt
  );
  ud.headPivot.rotation.x = ud.headLag;
  ud.headPivot.rotation.z = -ud.turnLean * 0.42;

  ud.tailSegments.forEach((joint, i) => {
    const pitchTarget =
      0.006 +
      ud.pelvisPivot.rotation.x * (0.13 + i * 0.04) -
      suspension * (0.006 + i * 0.002);
    const yawTarget =
      -ud.turnLean * (0.42 + i * 0.12) +
      Math.sin(phase * 0.30 - i * 0.44) * (0.007 + i * 0.003) * speedRatio;

    ud.tailPitchState[i] = THREE.MathUtils.damp(
      ud.tailPitchState[i] ?? pitchTarget,
      pitchTarget,
      Math.max(4.0, 8.2 - i * 1.0),
      dt
    );
    ud.tailYawState[i] = THREE.MathUtils.damp(
      ud.tailYawState[i] ?? yawTarget,
      yawTarget,
      Math.max(3.8, 7.8 - i * 0.9),
      dt
    );

    joint.rotation.x = ud.tailPitchState[i];
    joint.rotation.y = ud.tailYawState[i];
  });

  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "E") {
    const legs = Object.values(ud.legs);
    canvas.dataset.eIkClamped = legs.some((leg) => leg.ikClamped) ? "1" : "0";
    canvas.dataset.eMaxStanceSlip = String(ud.maxStanceSlip || 0);

    ud.minBodyY = Math.min(ud.minBodyY ?? bodyY, bodyY);
    ud.maxBodyY = Math.max(ud.maxBodyY ?? bodyY, bodyY);
    canvas.dataset.eVerticalRange = String(ud.maxBodyY - ud.minBodyY);
  }
}

function updateEndureInspectionPose(runner) {
  const ud = runner.group.userData;

  // Body-gate pose only. E locomotion is intentionally not claimed yet.
  ud.bodyMaster.position.y = 1.68;
  ud.bodyMaster.rotation.set(-0.035, 0, 0);
  ud.chestPivot.rotation.set(-0.015, 0, 0);
  ud.pelvisPivot.rotation.set(0.020, 0, 0);
  ud.neckPivot.rotation.set(-0.025, 0, 0);
  ud.headPivot.rotation.set(0.010, 0, 0);

  Object.values(ud.legs).forEach((leg) => {
    const targetZ = leg.fore ? 0.12 : -0.10;
    solveSprintLeg(leg, -1.52, targetZ, 0.0, 0);
  });

  ud.tailSegments.forEach((joint, i) => {
    joint.rotation.x = 0.010 - i * 0.010;
    joint.rotation.y = 0;
  });
}

function updateAgilityPose(runner, lateralVelocity, dt) {
  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / cfg.baseSpeed, 0, 1.18);
  const phase = ud.phase + runner.phaseBias;
  const cycle = wrap01(phase / TAU);
  const strideLength =
    ud.strideLength ||
    THREE.MathUtils.lerp(A_GAIT.minStrideWorld, A_GAIT.maxStrideWorld, speedRatio);

  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);
  ud.accelLean = THREE.MathUtils.damp(ud.accelLean ?? 0, accelError * 1.15, 9.5, dt);
  const targetBank = THREE.MathUtils.clamp(-lateralVelocity * 0.095, -0.34, 0.34);
  ud.turnLean = THREE.MathUtils.damp(ud.turnLean ?? 0, targetBank, 12.0, dt);

  const rearLoad = Math.max(0, Math.sin((cycle - 0.01) * TAU));
  const foreLoad = Math.max(0, Math.sin((cycle - 0.47) * TAU));
  const load = Math.max(rearLoad, foreLoad);
  const suspension = Math.pow(Math.max(0, -Math.sin((cycle - 0.08) * TAU)), 1.45);
  const spineWave = Math.sin((cycle - 0.10) * TAU);

  ud.bodyMaster.position.y =
    A_GAIT.baseY +
    suspension * 0.085 * speedRatio -
    load * 0.042 * speedRatio;

  const flex = spineWave * 0.125 * speedRatio;
  const turnFlex = Math.abs(ud.turnLean) * 0.14;

  ud.chestPivot.position.z = A_GAIT.chestBaseZ + flex * 0.48;
  ud.pelvisPivot.position.z = A_GAIT.pelvisBaseZ - flex * 0.56;
  ud.chestPivot.position.y = A_GAIT.chestBaseY - load * 0.024;
  ud.pelvisPivot.position.y = A_GAIT.pelvisBaseY - load * 0.020;

  const bodyMidZ = (ud.chestPivot.position.z + ud.pelvisPivot.position.z) * 0.5;
  ud.waist.position.z = bodyMidZ;
  ud.waist.scale.y = 1 + Math.abs(flex) * 1.20 + turnFlex;
  ud.keel.position.z = bodyMidZ;
  ud.keel.scale.z = 1 + Math.abs(flex) * 0.32;

  ud.bodyMaster.rotation.x =
    -0.075 * speedRatio -
    ud.accelLean * 0.09 +
    foreLoad * 0.024 -
    rearLoad * 0.018;
  ud.bodyMaster.rotation.z = ud.turnLean;

  // Opposed chest / pelvis roll makes lane changes originate from the body,
  // not from a camera-space tilt applied to a rigid hull.
  ud.chestPivot.rotation.x = -spineWave * 0.095 * speedRatio - foreLoad * 0.025;
  ud.pelvisPivot.rotation.x = spineWave * 0.120 * speedRatio + rearLoad * 0.030;
  ud.chestPivot.rotation.z = ud.turnLean * 0.42;
  ud.pelvisPivot.rotation.z = -ud.turnLean * 0.28;
  ud.chestPivot.rotation.y = -ud.turnLean * 0.20 - Math.sin(phase * 0.5) * 0.012;
  ud.pelvisPivot.rotation.y = ud.turnLean * 0.26 + Math.sin(phase * 0.5) * 0.018;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const strideRoot = Math.sin(localCycle * TAU);
    const liftRoot = Math.max(0, -Math.sin(localCycle * TAU));
    const outside = Math.sign(ud.turnLean || 0) === leg.side ? 1 : 0;

    leg.hip.position.z =
      (leg.fore ? 0.24 : -0.23) +
      strideRoot * (leg.fore ? 0.075 : 0.090) * speedRatio;
    leg.hip.position.y =
      (leg.fore ? -0.13 : -0.11) +
      liftRoot * 0.026 * speedRatio -
      load * 0.010 +
      outside * Math.abs(ud.turnLean) * 0.035;
  });

  const stanceDuration = A_GAIT.stance;
  const stanceSweep = strideLength * stanceDuration;
  const halfSweep = stanceSweep * 0.5;

  Object.values(ud.legs).forEach((leg) => {
    const localCycle = wrap01((phase + leg.phaseOffset) / TAU);
    const nominalReach = leg.fore ? 1.23 : 1.25;

    let targetZ;
    let targetY;
    let footPitch;

    if (localCycle < stanceDuration) {
      const u = localCycle / stanceDuration;
      targetZ = THREE.MathUtils.lerp(halfSweep, -halfSweep, u);
      targetY =
        -nominalReach +
        Math.sin(u * Math.PI) * 0.012 -
        load * 0.010;
      footPitch = THREE.MathUtils.lerp(-0.055, 0.115, u);

      const worldStridePoint = runner.distance + targetZ;
      if (!leg.stanceActive) {
        leg.stanceActive = true;
        leg.stanceAnchor = worldStridePoint;
      }
      const slip = Math.abs(worldStridePoint - leg.stanceAnchor);
      ud.maxStanceSlip = Math.max(ud.maxStanceSlip || 0, slip);
    } else {
      leg.stanceActive = false;
      const u = (localCycle - stanceDuration) / (1 - stanceDuration);
      const advance = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const liftShape = Math.pow(Math.sin(u * Math.PI), 1.12);
      const fold = Math.pow(Math.max(0, Math.sin(Math.min(1, u / 0.44) * Math.PI)), 1.10);

      targetZ = THREE.MathUtils.lerp(-halfSweep, halfSweep, advance);
      targetY =
        -nominalReach +
        liftShape * A_GAIT.swingLift +
        fold * (leg.fore ? 0.035 : 0.050);
      footPitch = -0.18 * liftShape + THREE.MathUtils.lerp(0.05, -0.02, u);
    }

    solveSprintLeg(leg, targetY, targetZ, footPitch, ud.turnLean);
  });

  const neckTarget =
    -0.018 -
    ud.chestPivot.rotation.x * 0.24 -
    ud.turnLean * 0.045;
  ud.neckLag = THREE.MathUtils.damp(ud.neckLag ?? neckTarget, neckTarget, 12.0, dt);
  ud.neckPivot.rotation.x = ud.neckLag;
  ud.neckPivot.rotation.z = ud.turnLean * 0.22;

  const headTarget =
    -ud.neckLag * 0.44 -
    ud.bodyMaster.rotation.x * 0.10;
  ud.headLag = THREE.MathUtils.damp(ud.headLag ?? headTarget, headTarget, 14.0, dt);
  ud.headPivot.rotation.x = ud.headLag;
  ud.headPivot.rotation.z = -ud.turnLean * 0.62;

  ud.tailSegments.forEach((joint, i) => {
    const pitchTarget =
      0.008 +
      ud.pelvisPivot.rotation.x * (0.14 + i * 0.05) -
      suspension * (0.006 + i * 0.002);
    const yawTarget =
      -ud.turnLean * (0.74 + i * 0.20) +
      Math.sin(phase * 0.42 - i * 0.48) * (0.012 + i * 0.005) * speedRatio;

    ud.tailPitchState[i] = THREE.MathUtils.damp(
      ud.tailPitchState[i] ?? pitchTarget,
      pitchTarget,
      Math.max(4.2, 8.8 - i * 1.0),
      dt
    );
    ud.tailYawState[i] = THREE.MathUtils.damp(
      ud.tailYawState[i] ?? yawTarget,
      yawTarget,
      Math.max(4.0, 8.4 - i * 1.0),
      dt
    );
    joint.rotation.x = ud.tailPitchState[i];
    joint.rotation.y = ud.tailYawState[i];
  });

  if (MOTION_REVIEW_MODE && REVIEW_MORPH === "A") {
    const legs = Object.values(ud.legs);
    canvas.dataset.aIkClamped = legs.some((leg) => leg.ikClamped) ? "1" : "0";
    canvas.dataset.aMaxStanceSlip = String(ud.maxStanceSlip || 0);

    ud.maxBank = Math.max(ud.maxBank || 0, Math.abs(ud.bodyMaster.rotation.z));
    ud.maxFlex = Math.max(
      ud.maxFlex || 0,
      Math.abs(ud.chestPivot.rotation.x - ud.pelvisPivot.rotation.x)
    );
    canvas.dataset.aMaxBank = String(ud.maxBank);
    canvas.dataset.aMaxFlex = String(ud.maxFlex);
  }
}

function updateAgilityInspectionPose(runner) {
  const ud = runner.group.userData;

  ud.bodyMaster.position.y = A_GAIT.baseY;
  ud.bodyMaster.rotation.set(-0.06, 0, 0);
  ud.chestPivot.rotation.set(-0.035, 0, 0);
  ud.pelvisPivot.rotation.set(0.050, 0, 0);
  ud.neckPivot.rotation.set(-0.02, 0, 0);
  ud.headPivot.rotation.set(0.01, 0, 0);

  Object.values(ud.legs).forEach((leg) => {
    const targetZ = leg.fore ? 0.10 : -0.08;
    solveSprintLeg(leg, -1.22, targetZ, -0.02, 0);
  });

  ud.tailSegments.forEach((joint, i) => {
    joint.rotation.x = 0.005 - i * 0.008;
    joint.rotation.y = 0;
  });
}

function updateCreaturePose(runner, lateralVelocity, dt = 1 / 60) {
  if (runner.morph === "S" && runner.group.userData.externalS) {
    updateHunyuanSprintPose(runner, lateralVelocity, dt);
    return;
  }
  if (runner.morph === "S") {
    updateSprintPose(runner, lateralVelocity, dt);
    return;
  }
  if (runner.morph === "P") {
    updatePowerPose(runner, lateralVelocity, dt);
    return;
  }
  if (runner.morph === "E") {
    if (INSPECT_MODE) {
      updateEndureInspectionPose(runner);
    } else {
      updateEndurePose(runner, lateralVelocity, dt);
    }
    return;
  }
  if (runner.morph === "A") {
    if (INSPECT_MODE) {
      updateAgilityInspectionPose(runner);
    } else {
      updateAgilityPose(runner, lateralVelocity, dt);
    }
    return;
  }

  const ud = runner.group.userData;
  const cfg = runner.cfg;
  const phase = ud.phase + runner.phaseBias;
  const speedRatio = THREE.MathUtils.clamp(runner.speed / cfg.baseSpeed, 0, 1.18);
  const bodyBob = Math.abs(Math.sin(phase * 0.5)) * cfg.bob * speedRatio;
  const strideDrive = cfg.stride * (0.35 + speedRatio * 0.65);

  ud.bodyMaster.position.y =
    2.05 + (cfg.leg - 1.15) * 0.48 + bodyBob;

  const accelError = (runner.targetSpeed - runner.speed) / Math.max(cfg.baseSpeed, 1);
  ud.accelLean = THREE.MathUtils.lerp(ud.accelLean, accelError * 1.7, 0.08);
  ud.turnLean = THREE.MathUtils.lerp(
    ud.turnLean,
    THREE.MathUtils.clamp(-lateralVelocity * cfg.laneLean * 0.18, -0.25, 0.25),
    0.12
  );

  ud.bodyMaster.rotation.x =
    -cfg.pitch * speedRatio - ud.accelLean * 0.12 + Math.sin(phase) * 0.016;
  ud.bodyMaster.rotation.z = ud.turnLean;
  ud.chestPivot.rotation.x = Math.sin(phase) * 0.028 * speedRatio;
  ud.pelvisPivot.rotation.x = -Math.sin(phase + 0.42) * 0.038 * speedRatio;
  ud.pelvisPivot.rotation.y = Math.sin(phase * 0.5) * 0.038 * speedRatio;
  ud.chestPivot.rotation.y = -Math.sin(phase * 0.5) * 0.028 * speedRatio;

  ud.neckPivot.rotation.x =
    -0.08 + Math.sin(phase * 0.5 + 0.8) * 0.048 * speedRatio;
  ud.headPivot.rotation.x =
    -Math.sin(phase * 0.5 + 1.4) * 0.055 * speedRatio;
  ud.headPivot.rotation.z = -ud.turnLean * 0.55;

  Object.values(ud.legs).forEach((leg, idx) => {
    const lp = phase + leg.phaseOffset;
    const s = Math.sin(lp);
    const forward = s * 0.88 * strideDrive;
    const stance = Math.cos(lp);
    const kneeBend =
      (stance < 0 ? Math.abs(stance) * 0.88 : 0.18 + Math.max(0, s) * 0.28) *
      cfg.footLift;

    leg.hip.rotation.x = forward;
    leg.knee.rotation.x = -0.22 - kneeBend;
    leg.foot.rotation.x = -forward * 0.28 + kneeBend * 0.54;

    const outerBias = idx % 2 === 0 ? -1 : 1;
    leg.hip.rotation.z = outerBias * ud.turnLean * 0.25;
  });

  ud.tailSegments.forEach((joint, i) => {
    const lag = phase * 0.42 - i * 0.52;
    const powerTail = runner.morph === "P";
    joint.rotation.y =
      Math.sin(lag) * (powerTail ? 0.055 + i * 0.014 : 0.16 + i * 0.035) * speedRatio -
      ud.turnLean * (0.55 + i * 0.18);
    joint.rotation.x =
      (powerTail ? 0.035 : 0.18) +
      Math.sin(lag * 0.82 + 0.7) *
        (powerTail ? 0.022 + i * 0.008 : 0.06 + i * 0.022) *
        speedRatio;
  });
}

function rankings() {
  return [...runners].sort((a, b) => b.distance - a.distance);
}

let selectedRunner = 0;
let agentTargetRunner = 0;
let agentAutoEnabled = INITIAL_AGENT_AUTO_ENABLED;
let agentFeedbackRunner = -1;
let agentFeedbackCommand = "NEUTRAL";
let agentFeedbackUntil = -999;
let requestedCamera = "AUTO";
let actualCamera = "PACK";
let paused = false;
let finished = false;
let raceTime = 0;
let simulationAccumulator = 0;
let raceStarted = !START_SEQUENCE_ENABLED;
let startSequenceElapsed = 0;
const SIMULATION_STEP = SIMPLIFIED_RACE_PAGE ? 1 / 60 : 1 / 120;
const MAX_SIMULATION_STEPS = SIMPLIFIED_RACE_PAGE ? 8 : 14;
let fpsAccumulator = 0;
let fpsFrames = 0;

const raceDirector = {
  camera: "PACK",
  focusId: 0,
  reason: "START",
  holdUntil: 0,
  lastLeaderId: 0,
  lastDecisionAt: -999,
  lastBreakawayAt: -999,
  accelerationShown: false,
  shotHistory: [],
  fullShotLog: []
};

function setDirectorFocus(focusId) {
  selectedRunner = focusId;
  runnerSelect.value = String(focusId);
  canvas.dataset.directorFocus = String(focusId);
}

function setDirectorShot(cameraMode, focusId, reason, holdSeconds) {
  raceDirector.camera = cameraMode;
  raceDirector.focusId = focusId;
  raceDirector.reason = reason;
  raceDirector.holdUntil = raceTime + holdSeconds;
  raceDirector.lastDecisionAt = raceTime;

  setDirectorFocus(focusId);

  canvas.dataset.directorCamera = cameraMode;
  canvas.dataset.directorReason = reason;
  canvas.dataset.directorDecisionCount = String(
    Number(canvas.dataset.directorDecisionCount || "0") + 1
  );

  raceDirector.shotHistory.push(`${reason}:${cameraMode}`);
  if (raceDirector.shotHistory.length > 12) raceDirector.shotHistory.shift();
  canvas.dataset.directorShotHistory = raceDirector.shotHistory.join(",");

  if (FULL_DIRECTOR_REVIEW_MODE) {
    raceDirector.fullShotLog.push({
      t: Number(raceTime.toFixed(3)),
      camera: cameraMode,
      reason,
      focus: focusId
    });
    canvas.dataset.directorFullShotLog = JSON.stringify(raceDirector.fullShotLog);
    canvas.dataset.directorFullShotCount = String(raceDirector.fullShotLog.length);
  }
}

function updateSimplifiedRaceDirector() {
  if (!SIMPLIFIED_RACE_PAGE || requestedCamera !== "AUTO" || runners.length === 0) return;

  if (!raceStarted) {
    raceDirector.focusId = ENTRY_RUNNER_ID;
    setDirectorFocus(ENTRY_RUNNER_ID);
    canvas.dataset.directorReason = "PRE_RACE_ENTRY";
    canvas.dataset.directorCamera = raceDirector.camera;
    return;
  }

  const order = rankings();
  const declaredWinner = runners
    .filter((runner) => Number.isFinite(runner.finishTime))
    .sort((a, b) => a.finishTime - b.finishTime || a.id - b.id)[0];
  const leader = declaredWinner || order[0];
  const second = order.find((runner) => runner.id !== leader.id) || leader;
  const leaderGap = Math.max(0, leader.distance - second.distance);
  const topPack = order.slice(0, 6);
  const packSpread =
    topPack.length > 1
      ? topPack[0].distance - topPack[topPack.length - 1].distance
      : 0;

  const leaderChanged = raceDirector.lastLeaderId !== leader.id;
  raceDirector.lastLeaderId = leader.id;

  const recentMove = order
    .slice(0, 8)
    .find((runner) => raceTime - runner.laneChangeStartedAt < 1.15);

  let overtakeAttempt = null;
  for (let rank = 0; rank < Math.min(7, order.length - 1); rank += 1) {
    const ahead = order[rank];
    const challenger = order[rank + 1];
    const gap = Math.max(0, ahead.distance - challenger.distance);
    const closingSpeed = challenger.speed - ahead.speed;
    const laneSeparation = Math.abs(challenger.laneX - ahead.laneX);

    if (
      gap >= 0.65 &&
      gap <= 4.8 &&
      closingSpeed >= 0.35 &&
      laneSeparation <= LANE_WIDTH * 1.35
    ) {
      overtakeAttempt = { ahead, challenger, gap, closingSpeed };
      break;
    }
  }

  if (raceTime < 3.8) {
    if (raceDirector.reason !== "START") {
      setDirectorShot("PACK", leader.id, "START", 3.8 - raceTime);
    } else {
      selectedRunner = leader.id;
    }
    return;
  }

  // The launch is still building after the opening PACK shot. Show that
  // acceleration once with a short LOW cut, using the already-validated
  // near-field speed cues and speed-linked FOV instead of inventing stronger
  // gait motion or camera shake.
  const accelerationGap = Math.max(0, leader.targetSpeed - leader.speed);
  if (
    !raceDirector.accelerationShown &&
    raceTime < 7.2 &&
    leader.speed > 7.0 &&
    accelerationGap > 0.75
  ) {
    raceDirector.accelerationShown = true;
    canvas.dataset.directorAccelerationShown = "1";
    canvas.dataset.directorAccelerationGap = accelerationGap.toFixed(2);
    setDirectorShot("LOW", leader.id, "ACCELERATION", 2.0);
    return;
  }

  if (leader.distance >= RACE_DISTANCE - 210) {
    if (leader.distance >= RACE_DISTANCE - 55) {
      if (raceDirector.reason !== "FINISH_FRONT") {
        setDirectorShot("FRONT", leader.id, "FINISH_FRONT", 2.5);
      } else {
        setDirectorFocus(leader.id);
      }
    } else if (leader.distance >= RACE_DISTANCE - 120) {
      if (raceDirector.reason !== "FINISH_SIDE") {
        setDirectorShot("SIDE", leader.id, "FINISH_SIDE", 3.0);
      } else {
        setDirectorFocus(leader.id);
      }
    } else if (raceDirector.reason !== "FINAL_CHASE") {
      setDirectorShot("CHASE", leader.id, "FINAL_CHASE", 3.5);
    } else {
      setDirectorFocus(leader.id);
    }
    return;
  }

  if (raceTime < raceDirector.holdUntil && !leaderChanged) {
    setDirectorFocus(raceDirector.focusId);
    return;
  }

  if (leaderChanged) {
    setDirectorShot("CHASE", leader.id, "LEAD_CHANGE", 2.9);
    return;
  }

  if (
    overtakeAttempt &&
    raceDirector.reason !== "OVERTAKE_ATTEMPT"
  ) {
    canvas.dataset.directorOvertakeGap = overtakeAttempt.gap.toFixed(2);
    canvas.dataset.directorOvertakeClosingSpeed =
      overtakeAttempt.closingSpeed.toFixed(2);
    canvas.dataset.directorOvertakeAhead = String(overtakeAttempt.ahead.id);
    canvas.dataset.directorOvertakeChallenger =
      String(overtakeAttempt.challenger.id);
    setDirectorShot(
      "SIDE",
      overtakeAttempt.challenger.id,
      "OVERTAKE_ATTEMPT",
      2.6
    );
    return;
  }

  if (recentMove) {
    setDirectorShot(
      recentMove.morph === "A" ? "LOW" : "CHASE",
      recentMove.id,
      "LANE_MOVE",
      2.5
    );
    return;
  }

  // Persistent race states must not immediately re-fire the same broadcast
  // shot after its hold expires. Otherwise AUTO can become a de-facto fixed
  // camera (for example a long BREAKAWAY LOW shot). Let the director insert a
  // different event/fallback shot before revisiting the persistent condition.
  if (
    leaderGap < 1.7 &&
    packSpread < 8.0 &&
    raceDirector.reason !== "LEAD_DUEL"
  ) {
    setDirectorShot("SIDE", leader.id, "LEAD_DUEL", 3.2);
    return;
  }

  if (
    packSpread < 11.5 &&
    raceDirector.reason !== "PACK_COMPRESSION"
  ) {
    setDirectorShot("PACK", leader.id, "PACK_COMPRESSION", 3.4);
    return;
  }

  if (
    leaderGap > 4.2 &&
    raceDirector.reason !== "BREAKAWAY" &&
    raceTime - raceDirector.lastBreakawayAt >= 8.0
  ) {
    raceDirector.lastBreakawayAt = raceTime;
    setDirectorShot("LOW", leader.id, "BREAKAWAY", 3.0);
    return;
  }

  const cycleIndex = Math.floor(raceTime / 3.1) % 3;
  const fallback = cycleIndex === 0 ? "CHASE" : cycleIndex === 1 ? "SIDE" : "PACK";
  setDirectorShot(fallback, leader.id, "RACE_FLOW", 3.1);
}

function autoCameraMode() {
  if (SIMPLIFIED_RACE_PAGE) {
    updateSimplifiedRaceDirector();
    return raceDirector.camera;
  }

  if (raceTime < 3.4) return "PACK";
  const cycle = (raceTime - 3.4) % 25;
  if (cycle < 5.0) return "CHASE";
  if (cycle < 9.0) return "LOW";
  if (cycle < 14.0) return "SIDE";
  if (cycle < 18.5) return "PACK";
  if (cycle < 22.0) return "FRONT";
  return "CHASE";
}

function packCenter(out) {
  let x = 0;
  let z = 0;
  let count = 0;
  const leaders = rankings().slice(0, 10);
  leaders.forEach((r) => {
    x += r.group.position.x;
    z += r.group.position.z;
    count += 1;
  });
  out.set(x / count, 1.8, z / count);
  return out;
}

let previousAppliedCamera = "PACK";

function updateCamera(dt) {
  actualCamera = requestedCamera === "AUTO" ? autoCameraMode() : requestedCamera;
  const focus = runners[selectedRunner];
  const focusPos = focus.group.position;

  let targetFov = 58;
  const raceSpeedRatio = SIMPLIFIED_RACE_PAGE
    ? THREE.MathUtils.clamp(focus.speed / 25, 0, 1)
    : 0;
  let speedFovBoost = 0;

  if (INSPECT_MODE || MOTION_REVIEW_MODE) {
    const powerReview = focus.morph === "P";
    const endureReview = focus.morph === "E";
    const agilityReview = focus.morph === "A";
    if (actualCamera === "SIDE") {
      desiredCamera.set(
        focusPos.x + (powerReview ? 8.8 : endureReview ? 8.3 : agilityReview ? 7.2 : 7.8),
        powerReview ? 3.15 : endureReview ? 2.85 : agilityReview ? 2.35 : 3.0,
        focusPos.z
      );
      desiredLook.set(
        focusPos.x,
        powerReview ? 1.48 : endureReview ? 1.35 : agilityReview ? 1.12 : 1.55,
        focusPos.z
      );
      targetFov = powerReview ? 44 : endureReview ? 43 : agilityReview ? 43 : 42;
    } else if (actualCamera === "LOW") {
      desiredCamera.set(
        focusPos.x + (powerReview ? 1.65 : endureReview ? 1.55 : agilityReview ? 1.25 : 1.35),
        powerReview ? 1.12 : endureReview ? 1.04 : agilityReview ? 0.82 : 1.02,
        focusPos.z - (powerReview ? 5.10 : endureReview ? 5.35 : agilityReview ? 4.65 : 4.35)
      );
      desiredLook.set(
        focusPos.x,
        powerReview ? 1.30 : endureReview ? 1.30 : agilityReview ? 1.06 : 1.34,
        focusPos.z + 0.35
      );
      targetFov = powerReview ? 48 : endureReview ? 48 : agilityReview ? 47 : 46;
    } else if (actualCamera === "CHASE") {
      desiredCamera.set(
        focusPos.x + (powerReview ? 2.45 : endureReview ? 2.15 : agilityReview ? 1.85 : 2.15),
        powerReview ? 2.60 : endureReview ? 2.35 : agilityReview ? 1.95 : 2.45,
        focusPos.z - (powerReview ? 6.05 : endureReview ? 6.15 : agilityReview ? 5.25 : 5.15)
      );
      desiredLook.set(
        focusPos.x,
        powerReview ? 1.44 : endureReview ? 1.34 : agilityReview ? 1.12 : 1.48,
        focusPos.z + 0.35
      );
      targetFov = powerReview ? 45 : endureReview ? 46 : agilityReview ? 45 : 43;
    } else if (actualCamera === "FRONT") {
      // Keep the long S body fully inside frame. The previous strong lateral
      // offset turned FRONT into an extreme 3/4 crop during live motion.
      desiredCamera.set(
        focusPos.x - (powerReview ? 0.95 : endureReview ? 0.70 : agilityReview ? 0.60 : 0.85),
        powerReview ? 2.55 : endureReview ? 2.25 : agilityReview ? 1.95 : 2.35,
        focusPos.z + (powerReview ? 8.20 : endureReview ? 6.35 : agilityReview ? 6.20 : 7.25)
      );
      desiredLook.set(
        focusPos.x,
        powerReview ? 1.40 : endureReview ? 1.32 : agilityReview ? 1.10 : 1.42,
        focusPos.z - 0.10
      );
      targetFov = powerReview ? 49 : endureReview ? 45 : agilityReview ? 46 : 47;
    } else {
      desiredCamera.set(focusPos.x + 5.5, 4.5, focusPos.z - 5.8);
      desiredLook.set(focusPos.x, 1.55, focusPos.z);
      targetFov = 43;
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamera.x, 7.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamera.y, 7.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamera.z, 7.5, dt);
    cameraLook.x = THREE.MathUtils.damp(cameraLook.x, desiredLook.x, 8.5, dt);
    cameraLook.y = THREE.MathUtils.damp(cameraLook.y, desiredLook.y, 8.5, dt);
    cameraLook.z = THREE.MathUtils.damp(cameraLook.z, desiredLook.z, 8.5, dt);
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8.0, dt);
    camera.updateProjectionMatrix();
    camera.lookAt(cameraLook);
    return;
  }

  if (actualCamera === "CHASE") {
    desiredCamera.set(
      focusPos.x + (SIMPLIFIED_RACE_PAGE ? 2.5 : 5.2),
      SIMPLIFIED_RACE_PAGE ? 2.6 : 4.4,
      focusPos.z - (SIMPLIFIED_RACE_PAGE ? 6.5 : 11.8)
    );
    desiredLook.set(
      focusPos.x,
      SIMPLIFIED_RACE_PAGE ? 1.45 : 1.75,
      focusPos.z + (SIMPLIFIED_RACE_PAGE ? 5.8 : 10.5)
    );
    speedFovBoost = SIMPLIFIED_RACE_PAGE ? raceSpeedRatio * 2.4 : 0;
    targetFov = SIMPLIFIED_RACE_PAGE ? 62 + speedFovBoost : 61;
  } else if (actualCamera === "LOW") {
    const autoLowShot = SIMPLIFIED_RACE_PAGE && requestedCamera === "AUTO";
    if (autoLowShot) {
      const accelerationLow = raceDirector.reason === "ACCELERATION";
      const centerward = focusPos.x <= 0 ? 1 : -1;
      const autoLowX = accelerationLow
        ? THREE.MathUtils.clamp(
            focusPos.x + centerward * 1.4,
            -TRACK_WIDTH / 2 + 2.0,
            TRACK_WIDTH / 2 - 2.0
          )
        : THREE.MathUtils.clamp(focusPos.x * 0.35, -4.5, 4.5);
      const autoLowLeadDistance = accelerationLow ? 10.5 : 16.0;
      desiredCamera.set(
        // Keep the already-reviewed short acceleration shot intact. Longer
        // race-flow LOW shots need more lead distance because damped tracking
        // otherwise closes roughly speed / transitionRate metres on a
        // 23-25 m/s leader and turns BREAKAWAY into a cropped grass-side view.
        autoLowX,
        1.02,
        focusPos.z + autoLowLeadDistance
      );
      desiredLook.set(
        focusPos.x,
        1.18,
        focusPos.z + 0.25
      );
      canvas.dataset.directorAutoLowProfile = "lead-front-quarter-inboard";
      canvas.dataset.directorAutoLowCameraX = autoLowX.toFixed(2);
      canvas.dataset.directorAutoLowLeadDistance =
        autoLowLeadDistance.toFixed(1);
      canvas.dataset.directorAutoLowPhase =
        accelerationLow ? "acceleration" : "race-flow";
    } else {
      desiredCamera.set(
        focusPos.x,
        SIMPLIFIED_RACE_PAGE ? 0.74 : 1.55,
        focusPos.z - (SIMPLIFIED_RACE_PAGE ? 2.8 : 8.0)
      );
      desiredLook.set(
        focusPos.x,
        SIMPLIFIED_RACE_PAGE ? 1.14 : 1.42,
        focusPos.z + (SIMPLIFIED_RACE_PAGE ? 4.5 : 15)
      );
    }
    speedFovBoost = SIMPLIFIED_RACE_PAGE ? raceSpeedRatio * 3.4 : 0;
    targetFov = SIMPLIFIED_RACE_PAGE
      ? (autoLowShot ? 66 : 74) + speedFovBoost
      : 72;
  } else if (actualCamera === "SIDE") {
    const side = focusPos.x <= 0 ? -1 : 1;
    desiredCamera.set(
      side * (TRACK_WIDTH / 2 + (SIMPLIFIED_RACE_PAGE ? 7.2 : 11.5)),
      SIMPLIFIED_RACE_PAGE ? 3.10 : 4.2,
      focusPos.z - (SIMPLIFIED_RACE_PAGE ? 5.0 : 0.6)
    );
    desiredLook.set(
      focusPos.x,
      SIMPLIFIED_RACE_PAGE ? 1.34 : 1.65,
      focusPos.z + (SIMPLIFIED_RACE_PAGE ? 2.0 : 1.5)
    );
    if (SIMPLIFIED_RACE_PAGE) {
      canvas.dataset.sideDepthOffset = "5.0";
      canvas.dataset.sideBroadcastAngle = "shallow-three-quarter";
    }
    targetFov = SIMPLIFIED_RACE_PAGE ? 52 : 52;
  } else if (actualCamera === "FRONT") {
    if (SIMPLIFIED_RACE_PAGE && requestedCamera === "AUTO") {
      const finishFrontZ =
        raceDirector.reason === "FINISH_FRONT"
          ? Math.max(focusPos.z + 10.2, RACE_DISTANCE + 18.0)
          : focusPos.z + 10.2;
      desiredCamera.set(
        focusPos.x - 1.2,
        2.45,
        finishFrontZ
      );
      desiredLook.set(
        focusPos.x,
        1.32,
        focusPos.z + 0.10
      );
      targetFov = raceDirector.reason === "FINISH_FRONT" ? 52 : 58;
      canvas.dataset.finishFrontProfile =
        raceDirector.reason === "FINISH_FRONT"
          ? "leader-centered-through-line"
          : "leader-centered";
      canvas.dataset.finishFrontCameraZ = finishFrontZ.toFixed(1);
    } else {
      desiredCamera.set(
        focusPos.x - 3.0,
        3.2,
        focusPos.z + 10.6
      );
      desiredLook.set(focusPos.x, 1.65, focusPos.z - 5.5);
      targetFov = 60;
    }
  } else {
    const center = packCenter(tempV);
    desiredCamera.set(
      center.x + 11,
      12.8,
      center.z - 21
    );
    desiredLook.set(center.x, 1.5, center.z + 7);
    targetFov = 54;
  }

  if (SIMPLIFIED_RACE_PAGE) {
    canvas.dataset.speedFovBoost = speedFovBoost.toFixed(2);
    canvas.dataset.speedParallaxCamera =
      actualCamera === "LOW" || actualCamera === "CHASE" ? "active" : "neutral";
  }

  const transitionRate =
    requestedCamera === "AUTO"
      ? (SIMPLIFIED_RACE_PAGE ? 4.1 : 2.6)
      : 3.8;

  const autoShotChanged =
    SIMPLIFIED_RACE_PAGE &&
    requestedCamera === "AUTO" &&
    previousAppliedCamera !== actualCamera;

  if (autoShotChanged) {
    // Distinct broadcast angles should cut cleanly. Gliding a camera from a
    // front shot through the pack into a chase shot looks like a broken free
    // camera, not deliberate race direction.
    camera.position.copy(desiredCamera);
    cameraLook.copy(desiredLook);
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
    previousAppliedCamera = actualCamera;
    canvas.dataset.directorCutCount = String(
      Number(canvas.dataset.directorCutCount || "0") + 1
    );
  }

  camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamera.x, transitionRate, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamera.y, transitionRate, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamera.z, transitionRate, dt);

  cameraLook.x = THREE.MathUtils.damp(cameraLook.x, desiredLook.x, transitionRate + 0.8, dt);
  cameraLook.y = THREE.MathUtils.damp(cameraLook.y, desiredLook.y, transitionRate + 0.8, dt);
  cameraLook.z = THREE.MathUtils.damp(cameraLook.z, desiredLook.z, transitionRate + 0.8, dt);

  if (actualCamera === "LOW" || actualCamera === "CHASE") {
    const speedRatio = Math.min(focus.speed / 25, 1);
    const shakeBase = actualCamera === "LOW" ? 0.035 : 0.018;
    const shake = speedRatio * shakeBase * (SIMPLIFIED_RACE_PAGE ? 1.45 : 1);
    camera.position.y += Math.sin(raceTime * 17) * shake;
    camera.position.x += Math.sin(raceTime * 13.7) * shake * 0.4;

    if (SIMPLIFIED_RACE_PAGE) {
      camera.fov += Math.sin(raceTime * 5.2) * 0.22 * speedRatio;
    }
  }

  camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.2, dt);
  camera.updateProjectionMatrix();
  camera.lookAt(cameraLook);
}

function updateHud(dt) {
  const focus = runners[selectedRunner];
  const rankOrder = finished
    ? [...runners].sort(
        (a, b) =>
          (a.finishTime ?? Number.POSITIVE_INFINITY) -
            (b.finishTime ?? Number.POSITIVE_INFINITY) ||
          a.id - b.id
      )
    : rankings();
  const rank = rankOrder.findIndex((r) => r.id === focus.id) + 1;
  distanceEl.textContent =
    `${Math.max(0, Math.min(RACE_DISTANCE, Math.floor(focus.distance)))} / ${RACE_DISTANCE} m`;
  speedEl.textContent = `${focus.speed.toFixed(1)} m/s`;
  morphEl.textContent = focus.morph;
  runnerNameEl.textContent = `${focus.name} · ${MORPHS[focus.morph].label}`;
  positionEl.textContent = `${rank} / ${RUNNER_COUNT}`;
  cameraEl.textContent = actualCamera;

  if (SIMPLIFIED_RACE_PAGE) {
    const agentTarget = runners[agentTargetRunner] || runners[0];
    if (agentTarget?.agent) {
      if (staminaReadoutEl) {
        staminaReadoutEl.textContent = `${Math.round(agentTarget.stamina * 100)}%`;
      }
      if (fatigueReadoutEl) {
        fatigueReadoutEl.textContent = `${Math.round(agentTarget.fatigue * 100)}%`;
      }
      if (pressureReadoutEl) {
        pressureReadoutEl.textContent = `${Math.round(agentTarget.pressure * 100)}%`;
      }
      if (creatureStateReadoutEl) {
        creatureStateReadoutEl.textContent = agentTarget.creatureState;
      }
      if (agentResponseReadoutEl) {
        agentResponseReadoutEl.textContent =
          agentTarget.agent.command === "NEUTRAL"
            ? "NEUTRAL"
            : `${agentTarget.agent.command} ${Math.round(agentTarget.agent.response * 100)}%`;
      }
      if (agentResultEl) {
        agentResultEl.textContent =
          agentTarget.agent.command === "NEUTRAL"
            ? agentTarget.agent.lastResult === "NEUTRAL"
              ? "No active command"
              : `Last: ${agentTarget.agent.lastResult}`
            : `${agentTarget.agent.entityId || agentTarget.agent.id} · ${agentTarget.agent.strategy} · ${agentTarget.agent.lastResult}`;
      }
      agentCommandButtons.forEach((button) => {
        button.classList.toggle(
          "active",
          button.dataset.agentCommand === agentTarget.agent.command
        );
        button.disabled = finished || !raceStarted;
      });
      if (agentTransferButton) {
        agentTransferButton.disabled = raceStarted && !finished;
      }

      canvas.dataset.agentTargetRunner = String(agentTarget.id);
      canvas.dataset.agentFocusCommand = agentTarget.agent.command;
      canvas.dataset.agentFocusResponse = agentTarget.agent.response.toFixed(3);
      canvas.dataset.agentFocusStamina = agentTarget.stamina.toFixed(3);
      canvas.dataset.agentFocusStaminaPrecise = agentTarget.stamina.toFixed(6);
      canvas.dataset.agentFocusStaminaBias =
        (agentTarget.staminaBias ?? 1).toFixed(3);
      canvas.dataset.agentFocusFatigue = agentTarget.fatigue.toFixed(3);
      canvas.dataset.agentFocusPressure = agentTarget.pressure.toFixed(3);
      canvas.dataset.agentFocusCreatureState = agentTarget.creatureState;
      canvas.dataset.agentFocusCommandFactor =
        agentTarget.agent.commandFactor.toFixed(3);
      canvas.dataset.agentFocusFatigueFactor =
        agentTarget.agent.fatigueFactor.toFixed(3);
      canvas.dataset.agentFocusEffectiveFactor =
        agentTarget.agent.effectiveFactor.toFixed(3);
      canvas.dataset.agentFocusEntityId =
        agentTarget.agent.entityId || agentTarget.agent.id;
      canvas.dataset.agentFocusStrategy =
        agentTarget.agent.strategy || "FIELD";
      canvas.dataset.agentFocusProfile =
        agentTarget.agent.profileKey || "balanced-v1";
      canvas.dataset.agentFocusCommandSource =
        agentTarget.agent.lastCommandSource || "NONE";
      canvas.dataset.agentBalanceModel = "fatigue-tradeoff-v1";
      canvas.dataset.individualStaminaModel = "efficiency-v1";
      canvas.dataset.agentBalanceReview = AGENT_BALANCE_REVIEW_MODE ? "1" : "0";
      canvas.dataset.agentModel = "command-only-creature-resolved";
    }

    const entryAgent = runners[ENTRY_RUNNER_ID]?.agent;
    if (entryAgent) {
      canvas.dataset.entryAgentAuto = agentAutoEnabled ? "1" : "0";
      canvas.dataset.entryAgentAutoCommandCount =
        String(entryAgent.autoCommandCount || 0);
      canvas.dataset.entryAgentAutoPushCount =
        String(entryAgent.autoPushCount || 0);
      canvas.dataset.entryAgentAutoConserveCount =
        String(entryAgent.autoConserveCount || 0);
      canvas.dataset.entryAgentAutoHistory =
        (entryAgent.autoHistory || [])
          .map((item) => `${item.t}:${item.command}`)
          .join(",");
    }

    const positioningDecisionCounts = runners.map(
      (runner) => runner.laneDecisionCount || 0
    );
    const positioningMinTrafficFactors = runners.map(
      (runner) => runner.minTrafficFactor ?? 1
    );
    canvas.dataset.positioningTotalDecisions = String(
      positioningDecisionCounts.reduce((sum, value) => sum + value, 0)
    );
    canvas.dataset.positioningMaxDecisions = String(
      Math.max(...positioningDecisionCounts)
    );
    canvas.dataset.positioningCongestedRunnerCount = String(
      positioningMinTrafficFactors.filter((value) => value < 0.985).length
    );
    canvas.dataset.positioningWorstTrafficFactor =
      Math.min(...positioningMinTrafficFactors).toFixed(3);

    const positioningRunner =
      (POSITIONING_REVIEW_MODE
        ? runners.find(
            (runner) =>
              String(runner.id) === canvas.dataset.positioningReviewSubject
          )
        : null) || runners[0];
    if (positioningRunner) {
      canvas.dataset.positioningModel = "clearance-score-with-hysteresis";
      canvas.dataset.positioningReview = POSITIONING_REVIEW_MODE ? "1" : "0";
      canvas.dataset.positioningRunnerLane = String(positioningRunner.lane);
      canvas.dataset.positioningRunnerTargetLane = String(positioningRunner.targetLane);
      canvas.dataset.positioningDecisionCount =
        String(positioningRunner.laneDecisionCount);
      canvas.dataset.positioningCurrentGap =
        positioningRunner.trafficGapAhead.toFixed(3);
      canvas.dataset.positioningTrafficFactor =
        positioningRunner.trafficFactor.toFixed(3);
      canvas.dataset.positioningMinTrafficFactor =
        positioningRunner.minTrafficFactor.toFixed(3);
      canvas.dataset.positioningDecisionCurrentGap =
        positioningRunner.lastLaneDecisionCurrentGap.toFixed(3);
      const positioningRunnerTraits = positioningTraits(positioningRunner);
      canvas.dataset.positioningProfile = positioningRunnerTraits.profile;
      canvas.dataset.positioningDecisionChosenGap =
        positioningRunner.lastLaneDecisionChosenGap.toFixed(3);
      canvas.dataset.positioningDecisionChosenRear =
        positioningRunner.lastLaneDecisionChosenRear.toFixed(3);
      canvas.dataset.positioningDecisionScoreGain =
        positioningRunner.lastLaneDecisionScoreGain.toFixed(3);
      canvas.dataset.positioningTraitHoldSeconds =
        positioningRunnerTraits.holdSeconds.toFixed(3);
      canvas.dataset.positioningTraitRetryDistance =
        positioningRunnerTraits.retryDistance.toFixed(3);
      canvas.dataset.positioningHoldRemaining =
        Math.max(0, positioningRunner.laneHoldUntil - raceTime).toFixed(3);
    }
    updateAgentFeedback();
  }

  fpsAccumulator += dt;
  fpsFrames += 1;
  if (fpsAccumulator >= 0.5) {
    fpsEl.textContent = `${Math.round(fpsFrames / fpsAccumulator)} FPS`;
    fpsAccumulator = 0;
    fpsFrames = 0;
  }
}

function formatRaceTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const remaining = safe - minutes * 60;
  return `${minutes}:${remaining.toFixed(3).padStart(6, "0")}`;
}

function renderRaceResults(finalOrder) {
  if (!finalOrder.length) return;

  const winner = finalOrder[0];
  const lastFinisher = finalOrder[finalOrder.length - 1];

  canvas.dataset.resultReady = "1";
  canvas.dataset.winnerDeclared = "1";
  canvas.dataset.winnerId = String(winner.id);
  canvas.dataset.winningTime = winner.finishTime.toFixed(3);
  canvas.dataset.finalClassification = JSON.stringify(
    finalOrder.map((runner, index) => ({
      rank: index + 1,
      id: runner.id,
      morph: runner.morph,
      time: Number(runner.finishTime.toFixed(3)),
      isEntry: runner.id === ENTRY_RUNNER_ID
    }))
  );
  const entryRank =
    finalOrder.findIndex((runner) => runner.id === ENTRY_RUNNER_ID) + 1;
  canvas.dataset.entryFinalRank = String(entryRank);
  recordEntryAgentRace(finalOrder);

  if (winnerNameEl) {
    winnerNameEl.textContent =
      `${winner.name} · ${winner.morph} / ${MORPHS[winner.morph].label}`;
  }
  if (winningTimeEl) {
    winningTimeEl.textContent = `WIN ${formatRaceTime(winner.finishTime)}`;
  }
  if (resultRaceTimeEl) {
    resultRaceTimeEl.textContent =
      `FIELD ${formatRaceTime(lastFinisher.finishTime)}`;
  }

  if (resultListEl) {
    resultListEl.replaceChildren();
    finalOrder.forEach((runner) => {
      const row = document.createElement("li");
      const runnerCell = document.createElement("span");
      runnerCell.className = "result-runner";

      const name = document.createElement("strong");
      name.textContent = runner.name;
      const morph = document.createElement("small");
      morph.textContent = runner.morph;
      runnerCell.append(name, morph);
      if (runner.id === ENTRY_RUNNER_ID) {
        row.classList.add("entry-result");
        const marker = document.createElement("small");
        marker.className = "entry-result-marker";
        marker.textContent = "YOUR ENTRY";
        runnerCell.append(marker);
      }

      const time = document.createElement("span");
      time.className = "result-time";
      time.textContent = formatRaceTime(runner.finishTime);

      row.append(runnerCell, time);
      resultListEl.append(row);
    });
  }

  if (resultPanel) {
    resultPanel.classList.remove("hidden");
    resultPanel.setAttribute("aria-hidden", "false");
  }
}

function finishCheck() {
  if (finished) return;

  const finishers = runners
    .filter((runner) => Number.isFinite(runner.finishTime))
    .sort((a, b) => a.finishTime - b.finishTime || a.id - b.id);

  if (finishers.length > 0 && canvas.dataset.winnerDeclared !== "1") {
    const winner = finishers[0];
    canvas.dataset.winnerDeclared = "1";
    canvas.dataset.winnerId = String(winner.id);
    canvas.dataset.winningTime = winner.finishTime.toFixed(3);
    raceStateEl.textContent = "FINALIZING";
    setDirectorFocus(winner.id);
  }

  if (finishers.length === RUNNER_COUNT) {
    finished = true;
    paused = true;
    const winner = finishers[0];
    setDirectorFocus(winner.id);
    raceStateEl.textContent = "FINISHED";
    pauseButton.textContent = "FINISHED";
    pauseButton.disabled = true;
    renderRaceResults(finishers);
  }
}

function reloadRaceSetupParam(key, value) {
  const next = new URLSearchParams(window.location.search);
  next.set(key, value);
  next.delete("finishReview");
  next.delete("fullDirectorReview");
  next.delete("agentBalanceReview");
  next.delete("positioningReview");
  next.delete("proxyReviewRunner");
  next.delete("visualSwap");
  next.delete("visualSwapRunner");
  next.delete("simRate");
  window.location.search = next.toString();
}

if (entryCompareButton) {
  entryCompareButton.addEventListener("click", () => {
    const isOpen =
      entryComparisonPanelEl &&
      !entryComparisonPanelEl.classList.contains("hidden");
    setEntryComparisonOpen(!isOpen);
  });
}

if (entryComparisonCloseButton) {
  entryComparisonCloseButton.addEventListener("click", () => {
    setEntryComparisonOpen(false);
  });
}

if (courseSelect) {
  courseSelect.addEventListener("change", () => {
    const selectedCourse = courseSelect.value;
    if (!RACE_COURSE_PROFILES[selectedCourse]) return;
    reloadRaceSetupParam("course", selectedCourse);
  });
}

if (entryCreatureSelect) {
  entryCreatureSelect.addEventListener("change", () => {
    reloadRaceSetupParam("entry", entryCreatureSelect.value);
  });
}

if (entryAgentSelect) {
  entryAgentSelect.addEventListener("change", () => {
    if (!ENTRY_AGENT_PROFILES[entryAgentSelect.value]) return;
    reloadRaceSetupParam("entryAgent", entryAgentSelect.value);
  });
}

if (agentTargetSelect) {
  agentTargetSelect.addEventListener("change", () => {
    agentTargetRunner = Number(agentTargetSelect.value);
    canvas.dataset.agentTargetRunner = String(agentTargetRunner);
  });
}

agentCommandButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const runner = runners[agentTargetRunner];
    if (!runner || !raceStarted || finished) return;
    if (agentAutoEnabled) setAgentAutoEnabled(false);
    issueAgentCommand(runner, button.dataset.agentCommand, "MANUAL");
  });
});

if (agentAutoButton) {
  agentAutoButton.addEventListener("click", () => {
    if (finished) return;
    setAgentAutoEnabled(!agentAutoEnabled);
  });
}

if (agentEvolveButton) {
  agentEvolveButton.addEventListener("click", () => {
    if (!finished) return;
    if (evolveEntryAgentVersion()) {
      window.location.reload();
    }
  });
}

if (agentTransferButton) {
  agentTransferButton.addEventListener("click", () => {
    transferEntryAgentOwnership(agentOwnerInputEl?.value);
  });
}

cameraButtons.forEach((button) => {
  button.addEventListener("click", () => {
    requestedCamera = button.dataset.camera;
    cameraButtons.forEach((b) => b.classList.toggle("active", b === button));
  });
});

runnerSelect.addEventListener("change", () => {
  selectedRunner = Number(runnerSelect.value);

  if (SIMPLIFIED_GAIT_PAGE) {
    const next = runners[selectedRunner];
    if (!next) return;
    const url = new URL(window.location.href);
    url.searchParams.set("morph", next.morph);
    window.location.href = url.toString();
  }
});

pauseButton.addEventListener("click", () => {
  if (finished) return;
  paused = !paused;
  pauseButton.textContent = paused ? "RESUME" : "PAUSE";
  raceStateEl.textContent = paused ? "PAUSED" : "RUNNING";
});

restartButton.addEventListener("click", () => {
  resetRace();
});

window.addEventListener("keydown", (event) => {
  const keys = {
    Digit1: "AUTO",
    Digit2: "CHASE",
    Digit3: "LOW",
    Digit4: "PACK",
    Digit5: "SIDE",
    Digit6: "FRONT"
  };
  if (keys[event.code]) {
    requestedCamera = keys[event.code];
    cameraButtons.forEach((b) => b.classList.toggle("active", b.dataset.camera === requestedCamera));
  }
  if (event.code === "Space") {
    event.preventDefault();
    pauseButton.click();
  }
});

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});



function updateStartSequence(dt) {
  if (!START_SEQUENCE_ENABLED || raceStarted) return;

  startSequenceElapsed += dt;
  canvas.dataset.startElapsed = startSequenceElapsed.toFixed(3);

  let phase = "READY";
  let label = "READY";
  if (startSequenceElapsed >= 0.60 && startSequenceElapsed < 1.20) {
    phase = "3";
    label = "3";
  } else if (startSequenceElapsed >= 1.20 && startSequenceElapsed < 1.80) {
    phase = "2";
    label = "2";
  } else if (startSequenceElapsed >= 1.80 && startSequenceElapsed < 2.40) {
    phase = "1";
    label = "1";
  } else if (
    startSequenceElapsed >= 2.40 &&
    (START_REVIEW_MODE || startSequenceElapsed < 3.05)
  ) {
    phase = "GO";
    label = "GO";
    if (!canvas.dataset.startGoRaceTime) {
      canvas.dataset.startGoRaceTime = raceTime.toFixed(3);
    }
  } else if (startSequenceElapsed >= 3.05) {
    raceStarted = true;
    phase = "RUNNING";
    label = "";
    raceStateEl.textContent = "RUNNING";
    pauseButton.disabled = false;
    if (startSequenceEl) {
      startSequenceEl.classList.add("hidden");
      startSequenceEl.setAttribute("aria-hidden", "true");
    }
  }

  if (!raceStarted) {
    raceStateEl.textContent =
      phase === "READY" ? "READY" : phase === "GO" ? "GO" : "COUNTDOWN";
  }

  canvas.dataset.startPhase = phase;
  if (startSequenceEl) startSequenceEl.dataset.phase = phase;
  if (startSequenceLabelEl) startSequenceLabelEl.textContent = label;
}

function animate() {
  const frameWorkStartedAt = SIMPLIFIED_RACE_PAGE ? performance.now() : 0;
  let poseWorkMs = 0;
  let syncWorkMs = 0;

  // Keep race speed independent from render FPS. Race physics and gait phase
  // stay fixed at 60 Hz; articulated transforms are solved only for frames
  // that can actually be shown.
  const rawDt = Math.min(clock.getDelta(), 0.12);
  const cameraDt = Math.min(rawDt, 0.05);
  const poseDt = Math.max(rawDt, 1 / 240);

  if (!paused) {
    if (!raceStarted) {
      updateStartSequence(rawDt);
      simulationAccumulator = 0;
      canvas.dataset.raceTime = raceTime.toFixed(3);
      canvas.dataset.simulationSteps = "0";
    } else {
      const maxSimulationSteps =
        Math.ceil(MAX_SIMULATION_STEPS * SIMULATION_RATE);
      simulationAccumulator = Math.min(
        simulationAccumulator + rawDt * SIMULATION_RATE,
        SIMULATION_STEP * maxSimulationSteps
      );

      let simulationSteps = 0;
      while (
        simulationAccumulator >= SIMULATION_STEP &&
        simulationSteps < maxSimulationSteps &&
        !finished
      ) {
        raceTime += SIMULATION_STEP;
        runners.forEach((runner) => updateRunner(runner, SIMULATION_STEP));
        finishCheck();
        simulationAccumulator -= SIMULATION_STEP;
        simulationSteps += 1;

        if (
          LAUNCH_TIMING_REVIEW &&
          launchTimingPauseAt !== null &&
          raceTime + 1e-9 >= launchTimingPauseAt
        ) {
          paused = true;
          launchTimingPauseAt = null;
          simulationAccumulator = 0;
          canvas.dataset.launchTimingPausedAt = raceTime.toFixed(3);
          pauseButton.textContent = "RESUME";
          break;
        }
      }

      canvas.dataset.raceTime = raceTime.toFixed(3);
      canvas.dataset.simulationSteps = String(simulationSteps);
    }
  } else {
    simulationAccumulator = 0;
  }

  // Camera/director still decides the race focus, but all 18 visible subjects
  // share the articulated instanced representation in the race page.
  updateCamera(cameraDt);
  updateSimplifiedRaceLodSelection();

  if (SIMPLIFIED_RACE_PAGE) {
    const poseStartedAt = performance.now();
    runners.forEach((runner) => {
      updateSimplifiedRaceProxyCanonicalPose(
        runner,
        paused ? cameraDt : poseDt
      );
      updateRaceVisualSwap(
        runner,
        paused ? cameraDt : poseDt
      );
    });
    poseWorkMs = performance.now() - poseStartedAt;

    const syncStartedAt = performance.now();
    syncSimplifiedRaceProxyInstances();
    syncWorkMs = performance.now() - syncStartedAt;

    canvas.dataset.poseUpdateMode = "canonical-instanced-all";
    canvas.dataset.proxyCanonicalGait = "1";
  } else if (paused) {
    runners.forEach((runner) => {
      updateCreaturePose(runner, 0, cameraDt);
    });
  }

  updateHud(rawDt);
  const renderStartedAt = SIMPLIFIED_RACE_PAGE ? performance.now() : 0;
  renderer.render(scene, camera);
  if (SIMPLIFIED_RACE_PAGE) {
    const renderWorkMs = performance.now() - renderStartedAt;
    const totalWorkMs = performance.now() - frameWorkStartedAt;
    const otherWorkMs = Math.max(0, totalWorkMs - poseWorkMs - syncWorkMs - renderWorkMs);

    canvas.dataset.renderCalls = String(renderer.info.render.calls);
    canvas.dataset.renderTriangles = String(renderer.info.render.triangles);
    canvas.dataset.perfPoseMs = poseWorkMs.toFixed(3);
    canvas.dataset.perfSyncMs = syncWorkMs.toFixed(3);
    canvas.dataset.perfRenderMs = renderWorkMs.toFixed(3);
    canvas.dataset.perfOtherMs = otherWorkMs.toFixed(3);
    canvas.dataset.perfTotalWorkMs = totalWorkMs.toFixed(3);
  }
  requestAnimationFrame(animate);
}

async function boot() {
  addWorld();
  applySimplifiedRaceWorldMaterials();
  await prepareHunyuanSAsset();
  await prepareRaceVisualSwapAsset();
  initializeCourseUi();
  createRunners();
  initializeRaceEntryUi();
  resetRace();
  syncAgentAutoUi();

  if (SIMPLIFIED_RACE_PAGE) {
    canvas.dataset.simplifiedRace = "1";
    canvas.dataset.runnerCount = String(runners.length);
    canvas.dataset.morphSet = [...new Set(runners.map((runner) => runner.morph))].join("");
    canvas.dataset.simulationHz = String(Math.round(1 / SIMULATION_STEP));
    canvas.dataset.courseProfile = RACE_COURSE_PROFILE.id;
    canvas.dataset.courseLabel = RACE_COURSE_PROFILE.label;
    canvas.dataset.courseSurface = RACE_COURSE_PROFILE.surface || "FIRM";
    canvas.dataset.courseTrackColor =
      `#${(RACE_COURSE_PROFILE.trackColor ?? 0x3a4146)
        .toString(16)
        .padStart(6, "0")}`;
    canvas.dataset.courseDistance = String(RACE_COURSE_PROFILE.distance);
    canvas.dataset.courseWorldEnd = String(WORLD_END);
    canvas.dataset.courseFitS = String(RACE_COURSE_PROFILE.morphPaceFit.S);
    canvas.dataset.courseFitP = String(RACE_COURSE_PROFILE.morphPaceFit.P);
    canvas.dataset.courseFitE = String(RACE_COURSE_PROFILE.morphPaceFit.E);
    canvas.dataset.courseFitA = String(RACE_COURSE_PROFILE.morphPaceFit.A);
    canvas.dataset.courseFatigueS =
      String(RACE_COURSE_PROFILE.fatigueBuildFit.S);
    canvas.dataset.courseFatigueP =
      String(RACE_COURSE_PROFILE.fatigueBuildFit.P);
    canvas.dataset.courseFatigueE =
      String(RACE_COURSE_PROFILE.fatigueBuildFit.E);
    canvas.dataset.courseFatigueA =
      String(RACE_COURSE_PROFILE.fatigueBuildFit.A);
    canvas.dataset.simulationRate = String(SIMULATION_RATE);
    canvas.dataset.entryRunnerId = String(ENTRY_RUNNER_ID);
    canvas.dataset.entryAgentId = ENTRY_AGENT_PROFILE.id;
    canvas.dataset.entryAgentStrategy = ENTRY_AGENT_PROFILE.strategy;

    if (
      Number.isInteger(PROXY_REVIEW_RUNNER) &&
      PROXY_REVIEW_RUNNER >= 0 &&
      PROXY_REVIEW_RUNNER < runners.length
    ) {
      selectedRunner = PROXY_REVIEW_RUNNER;
      runnerSelect.value = String(PROXY_REVIEW_RUNNER);
      requestedCamera = "SIDE";
      actualCamera = "SIDE";
      cameraButtons.forEach((button) => {
        button.classList.toggle("active", button.dataset.camera === "SIDE");
      });
      canvas.dataset.proxyReviewFocus = String(PROXY_REVIEW_RUNNER);
    }
  }

  if (INSPECT_MODE || MOTION_REVIEW_MODE) {
    const reviewIndex = Math.max(
      0,
      runners.findIndex((runner) => runner.morph === REVIEW_MORPH)
    );
    selectedRunner = reviewIndex;
    runnerSelect.value = String(reviewIndex);
    const focus = runners[reviewIndex];

    runners.forEach((runner, index) => {
      runner.group.visible = index === reviewIndex;
    });

    focus.lane = 4;
    focus.targetLane = 4;
    focus.laneX = 0;
    focus.distance = 80;
    focus.speed = LAUNCH_TIMING_REVIEW ? 0 : focus.cfg.baseSpeed;
    focus.targetSpeed = focus.cfg.baseSpeed;
    focus.nextLaneDecision = Number.POSITIVE_INFINITY;
    focus.group.position.set(0, 0, focus.distance);
    focus.group.userData.phase = 1.18;

    if (focus.morph === "S") {
      focus.group.userData.strideLength = S_GAIT.maxStrideWorld;
    } else if (focus.morph === "P") {
      focus.group.userData.strideLength = P_GAIT.maxStrideWorld;
    } else if (focus.morph === "E") {
      focus.group.userData.strideLength = E_GAIT.maxStrideWorld;
    } else if (focus.morph === "A") {
      focus.group.userData.strideLength = A_GAIT.maxStrideWorld;
    }
    updateCreaturePose(focus, 0, 0);

    raceTime = LAUNCH_TIMING_REVIEW ? 0 : 6;
    canvas.dataset.launchTimingReview = LAUNCH_TIMING_REVIEW ? "1" : "0";
    requestedCamera = "SIDE";
    actualCamera = "SIDE";
    cameraButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.camera === "SIDE");
    });

    if (INSPECT_MODE) {
      paused = true;
      pauseButton.textContent = "RESUME";
      raceStateEl.textContent = "INSPECT";
    } else if (LAUNCH_TIMING_HOLD) {
      paused = true;
      pauseButton.textContent = "RESUME";
      raceStateEl.textContent = "MOTION REVIEW";
      canvas.dataset.launchTimingHold = "1";
    } else {
      paused = false;
      pauseButton.textContent = "PAUSE";
      raceStateEl.textContent = "MOTION REVIEW";
      canvas.dataset.launchTimingHold = "0";
    }
  }

  const isolatedReview = INSPECT_MODE || MOTION_REVIEW_MODE;
  camera.position.set(isolatedReview ? 7.8 : 11, isolatedReview ? 3.0 : 13, isolatedReview ? 80 : -22);
  cameraLook.set(0, 1.6, isolatedReview ? 80 : 8);
  camera.lookAt(cameraLook);

  loading.classList.add("hidden");
  requestAnimationFrame(animate);
}

boot().catch((error) => {
  console.error(error);
  loading.textContent = "Motion First failed to start";
  loading.classList.remove("hidden");
});

