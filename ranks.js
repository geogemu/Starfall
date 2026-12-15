const STARFALL_RANKS = [
  { score: 25, name: "Star Seeker", color: "#e6c97a", glow: "0 0 6px rgba(230, 201, 122, 0.6)" },
  { score: 50, name: "Star Catcher", color: "#f0d98a", glow: "0 0 8px rgba(240, 217, 138, 0.7)" },
  { score: 75, name: "Star Chaser", color: "#ffe29a", glow: "0 0 10px rgba(255, 226, 154, 0.8)" },
  { score: 100, name: "Star Collector", color: "#fff2b0", glow: "0 0 14px rgba(255, 242, 176, 0.9)" },
  { score: 150, name: "Star Lord", color: "#ffe68a", glow: "0 0 16px rgba(255, 230, 138, 0.95)" },
  { score: 250, name: "Star Conqueror", color: "#ffd966", glow: "0 0 18px #ffd966" },
  { score: 500, name: "Star Legend", color: "#ffdf85", glow: "0 0 22px #ffdf85" },
  { score: 1000, name: "Star God", color: "#fff7cc", glow: "0 0 30px #fff7cc" }
];
function formatScoreboardPlayer(playerId) {
  return playerId.replace(/^([RGBY])-([αβ]) \(ALT\)$/, "$2-$1 (ALT)");
}
function getPlayerColor(playerId) {
  if (playerId.startsWith("R-")) return "#ff7070";
  if (playerId.startsWith("G-")) return "#75ed91";
  if (playerId.startsWith("B-")) return "#70b7ff";
  if (playerId.startsWith("Y-")) return "#ffe66b";
  if (playerId.startsWith("Dev-")) return "#cd91ff";
  return "#ffffff";
}
