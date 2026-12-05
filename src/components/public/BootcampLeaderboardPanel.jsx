import React from "react";
import { Icon } from "@iconify/react";
import { formatDurationClock } from "../../utils/bootcampUtils.js";

const CrownBadge = ({ rank }) => {
  const palette =
    rank === 1
      ? { body: "#FBBF24", shade: "#D97706", gem: "#EC4899", glow: "drop-shadow-[0_6px_18px_rgba(251,191,36,0.55)]" }
      : rank === 2
      ? { body: "#E2E8F0", shade: "#94A3B8", gem: "#34D399", glow: "drop-shadow-[0_4px_14px_rgba(226,232,240,0.4)]" }
      : { body: "#D99B66", shade: "#92400E", gem: "#FACC15", glow: "drop-shadow-[0_4px_14px_rgba(217,155,102,0.4)]" };

  const sizeClass = rank === 1 ? "w-14 h-11 sm:w-16 sm:h-12" : "w-11 h-9 sm:w-12 sm:h-10";

  return (
    <svg viewBox="0 0 64 48" className={`${sizeClass} ${palette.glow}`} aria-hidden="true">
      <path
        d="M8 38L4 14L19 25L32 8L45 25L60 14L56 38H8Z"
        fill={palette.body}
        stroke={palette.shade}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="8" y="38" width="48" height="6" rx="3" fill={palette.shade} />
      <circle cx="32" cy="7" r="3" fill={palette.body} />
      <circle cx="4" cy="13" r="2.5" fill={palette.body} />
      <circle cx="60" cy="13" r="2.5" fill={palette.body} />
      <polygon points="32,21 37,27 32,33 27,27" fill={palette.gem} />
    </svg>
  );
};

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const PodiumSlot = ({ entry, position }) => {
  const isFirst = position === 1;
  const isSecond = position === 2;
  const label = isFirst ? "1st" : isSecond ? "2nd" : "3rd";

  const ringColor = isFirst
    ? "border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.35)]"
    : isSecond
    ? "border-slate-300 shadow-[0_0_18px_rgba(203,213,225,0.25)]"
    : "border-amber-600/80 shadow-[0_0_18px_rgba(217,119,6,0.25)]";

  const avatarSize = isFirst ? "w-14 h-14 sm:w-16 sm:h-16 text-base" : "w-11 h-11 sm:w-13 sm:h-13 text-xs sm:text-sm";
  const pedestalHeight = isFirst
    ? "h-36 sm:h-44"
    : isSecond
    ? "h-28 sm:h-34"
    : "h-24 sm:h-28";

  return (
    <div
      className={`flex flex-col items-center justify-end min-w-0 ${
        isFirst ? "order-2 z-20" : isSecond ? "order-1 z-10" : "order-3 z-10"
      }`}
    >
      {entry ? (
        <div className="flex flex-col items-center mb-2.5 sm:mb-3 px-1 w-full">
          <div className="mb-1.5">
            <CrownBadge rank={position} />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2 max-w-full justify-center">
            <div className="relative shrink-0">
              <div
                className={`${avatarSize} rounded-full border-2 ${ringColor} bg-gradient-to-br from-[#1b3a75] to-[#0c1d42] text-white font-black flex items-center justify-center`}
              >
                {getInitials(entry.full_name)}
              </div>
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[9px] font-black leading-none shadow-md">
                #{position}
              </span>
            </div>

            <div className="min-w-0 text-center sm:text-left mt-1 sm:mt-0 w-full sm:w-auto px-1 sm:px-0">
              <p className="text-[11px] sm:text-xs font-black text-white truncate max-w-[115px] mx-auto sm:mx-0 flex items-center justify-center sm:justify-start gap-1">
                <span className="truncate">{entry.full_name}</span>
                {entry.is_me && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#091836] text-[8px] font-black uppercase shrink-0">
                    YOU
                  </span>
                )}
              </p>
              <div className="mt-0.5 sm:mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/10 text-[10px] font-bold text-amber-300">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-500 text-[#07142e] text-[8px] font-black hidden sm:inline-flex items-center justify-center">
                  P
                </span>
                <span>
                  {entry.score}/{entry.total_questions}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center mb-3 opacity-45">
          <CrownBadge rank={position} />
          <div className="mt-2 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-slate-400">
            Open Spot
          </div>
        </div>
      )}

      {/* 3D Navy Perspective Pedestal */}
      <div className="w-full flex flex-col">
        {/* Top Angled Surface */}
        <div
          className="h-4 sm:h-5 mx-1 sm:mx-1.5 rounded-t-lg border-t border-white/15"
          style={{
            background: "linear-gradient(180deg, #1b366e 0%, #11244f 100%)",
            transform: "perspective(240px) rotateX(22deg)",
            transformOrigin: "bottom center",
          }}
        />
        {/* Front Face */}
        <div
          className={`${pedestalHeight} w-full rounded-b-xl border-x border-b border-white/10 flex items-center justify-center relative overflow-hidden shadow-[0_18px_40px_rgba(2,6,23,0.75)]`}
          style={{
            background: isFirst
              ? "linear-gradient(180deg, #142a5c 0%, #091636 72%, #050d21 100%)"
              : "linear-gradient(180deg, #10234d 0%, #07122b 75%, #050d21 100%)",
          }}
        >
          <span
            className={`font-black tracking-tight select-none leading-none ${
              isFirst
                ? "text-4xl sm:text-6xl text-white/25"
                : "text-3xl sm:text-5xl text-white/15"
            }`}
          >
            {label}
          </span>
          {entry && (
            <span className="absolute bottom-2.5 text-[10px] font-bold text-sky-200/70">
              {formatDurationClock(entry.time_taken_seconds)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default function BootcampLeaderboardPanel({ cbt, leaderboard }) {
  const topThree = Array.isArray(leaderboard?.top_three) ? leaderboard.top_three : [];
  const rawEntries = Array.isArray(leaderboard?.entries) ? leaderboard.entries : topThree;
  const myEntry = leaderboard?.my_entry || null;
  const totalParticipants = Number(leaderboard?.total_participants ?? rawEntries.length ?? 0);

  const first = topThree.find((e) => Number(e.rank) === 1) || topThree[0] || null;
  const second = topThree.find((e) => Number(e.rank) === 2) || topThree[1] || null;
  const third = topThree.find((e) => Number(e.rank) === 3) || topThree[2] || null;

  const restEntries = rawEntries.filter((e) => Number(e.rank) > 3);
  const myInRest = myEntry && restEntries.some((e) => e.participant_id === myEntry.participant_id);
  const showSeparateMyEntry = Boolean(myEntry && Number(myEntry.rank) > 3 && !myInRest);

  const renderAccuracy = (entry) => {
    if (entry.accuracy !== undefined && entry.accuracy !== null) {
      return `${entry.accuracy}%`;
    }
    if (Number(entry.total_questions) > 0) {
      return `${Math.round((Number(entry.score) / Number(entry.total_questions)) * 1000) / 10}%`;
    }
    return "—";
  };

  const renderTableRow = (entry, isPinned = false) => (
    <tr
      key={`${isPinned ? "pinned-" : ""}${entry.rank}-${entry.participant_id}`}
      data-testid={entry.is_me || isPinned ? "my-pinned-rank-row" : undefined}
      className={`border-b border-white/5 transition-colors ${
        entry.is_me || isPinned
          ? "bg-amber-400/10 hover:bg-amber-400/15"
          : "hover:bg-white/[0.03]"
      }`}
    >
      <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
        <div className="inline-flex items-center gap-2 font-black text-xs sm:text-sm text-sky-200">
          <Icon
            icon="lucide:trophy"
            className={`w-4 h-4 ${
              entry.is_me || isPinned ? "text-amber-400" : "text-sky-400/80"
            }`}
          />
          <span>#{entry.rank}</span>
        </div>
      </td>
      <td className="py-3.5 px-3 sm:px-4 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-full bg-[#152d60] border border-white/15 text-white text-[11px] font-black flex items-center justify-center shrink-0">
            {getInitials(entry.full_name)}
          </span>
          <span className="font-bold text-xs sm:text-sm text-white truncate">
            {entry.full_name}
          </span>
          {(entry.is_me || isPinned) && (
            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#07142e] text-[9px] font-black uppercase tracking-wider shrink-0">
              {isPinned ? "YOUR POSITION" : "YOU"}
            </span>
          )}
        </div>
      </td>
      <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 font-black text-xs">
          {entry.score} / {entry.total_questions} pts
        </span>
      </td>
      <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap text-xs font-semibold text-slate-300">
        {formatDurationClock(entry.time_taken_seconds)}
      </td>
      <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap text-right">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-black text-xs">
          {renderAccuracy(entry)}
        </span>
      </td>
    </tr>
  );

  return (
    <div className="rounded-[28px] overflow-hidden border border-[#1a3366] bg-[#050d21] text-white shadow-2xl">
      {/* Top Podium Arena with Subtle Radial Sunburst */}
      <div
        className="relative px-4 sm:px-8 pt-6 pb-2 overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 50% 25%, rgba(30, 64, 140, 0.45) 0%, rgba(7, 19, 46, 0.96) 62%, #050d21 100%)",
        }}
      >
        {/* Decorative Sunburst Rays behind 1st place */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              "repeating-conic-gradient(from -12deg at 50% 26%, rgba(147, 197, 253, 0.14) 0deg 8deg, transparent 8deg 24deg)",
          }}
        />

        {/* Arena Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#BB9E7F] block">
              Bootcamp Leadership Board
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
              {cbt?.title || "Leaderboard Standings"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {myEntry && (
              <span className="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-black">
                Your Rank: #{myEntry.rank}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
              {totalParticipants} {totalParticipants === 1 ? "completed" : "completed"}
            </span>
          </div>
        </div>

        {/* Podium OR Empty State */}
        {topThree.length === 0 ? (
          <div className="relative z-10 py-14 text-center rounded-2xl bg-white/[0.03] border border-white/10 mb-6">
            <Icon icon="lucide:trophy" className="w-10 h-10 text-amber-400/70 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-200">
              No completed submissions yet.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Complete the CBT exam practice to claim 1st place on the podium!
            </p>
          </div>
        ) : (
          <div className="relative z-10 grid grid-cols-3 gap-2 sm:gap-5 items-end max-w-2xl mx-auto pt-3">
            <PodiumSlot entry={second} position={2} />
            <PodiumSlot entry={first} position={1} />
            <PodiumSlot entry={third} position={3} />
          </div>
        )}
      </div>

      {/* Standings Table (Ranks 4+ and Pinned Rank) */}
      {(restEntries.length > 0 || showSeparateMyEntry || topThree.length > 0) && (
        <div className="bg-[#040b1b] border-t border-white/10 px-3 sm:px-6 py-4">
          {restEntries.length === 0 && !showSeparateMyEntry ? (
            <p className="text-center text-xs text-slate-400 py-3 font-medium">
              Ranks #4 and below will appear here once more participants complete the CBT.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400 border-b border-white/10">
                    <th className="py-2.5 px-3 sm:px-4">Place</th>
                    <th className="py-2.5 px-3 sm:px-4">Student</th>
                    <th className="py-2.5 px-3 sm:px-4">Score</th>
                    <th className="py-2.5 px-3 sm:px-4">Time</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {restEntries.map((entry) => renderTableRow(entry, false))}
                  {showSeparateMyEntry && renderTableRow(myEntry, true)}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
