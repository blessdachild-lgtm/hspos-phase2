import React, { useState, useEffect, useCallback } from "react";
import {
  validDecisionCounts,
  decisionGatePassed,
  parseDecisionCounts,
  gateLogsComplete,
  phase3OriginFor,
  phase3HandoffUrl,
  trimLogText,
  isMeaningfulEvidence,
  parsePhase2State,
} from "./hsposLogic.mjs";

const FONTS_CSS = `@import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=Syne:wght@400;500;600;700;800&display=swap');`;

const SOCIAL_MODULES = [
  {
    id: "state", number: 1, title: "State Regulation", impediment: "State Breakdown",
    subtitle: "Your nervous system is overriding your execution.", engine: "Engine 2",
    color: "#E8833A", colorDim: "#1C1209", colorBorder: "#3D2810",
    phases: [
      { name: "Installation", days: [1, 2] },
      { name: "Activation Exposure", days: [3, 4, 5] },
      { name: "Integration", days: [6, 7] },
    ],
    days: [
      { day: 1, title: "Baseline Calibration", phase: "A", objective: "A52 becomes a daily physical habit, not a concept you know about.", content: "Three A52 sessions today: morning, midday, evening.\n\nA52 is the foundational breathing protocol this system runs on: 5-second inhale through the nose, 5-second exhale through the mouth, 2-second hold at the bottom. One cycle is twelve seconds. It activates your parasympathetic nervous system — the biological brake on your stress response. Everything else in this system depends on your ability to run this on demand.\n\nThe only thing you're tracking is whether you did it. Not how it felt. Not whether you're calmer.", logPrompt: "What did your body feel like before and after each session?", metric: "Did you run all three sessions? Yes or no." },
      { day: 2, title: "State Awareness Under Zero Pressure", phase: "A", objective: "Build the internal sensor that MIRP requires.", mirpIntro: true, content: "Same three A52 sessions. Add one thing: during normal daily interactions — coworker, cashier, whoever — notice your body state without trying to change it.\n\nShoulders tight? Breathing shallow? Heart rate up? If you can't notice state shifts when nothing is at stake, you won't catch them when something is.\n\nThis is the sensor MIRP runs on. You can't reset what you can't detect.", logPrompt: "What physical state did you notice during a normal interaction today? What surprised you?", metric: "Did you notice a body-state shift during at least one low-stakes interaction?" },
      { day: 3, title: "Pre-Contact Regulation", phase: "B", objective: "Run A52 under increasing social pressure.", content: "Before any social interaction you'd normally find even mildly activating, run one A52 cycle. One. Not ten minutes — one cycle. 5 in, 5 out, 2 hold.\n\nThen enter. The goal isn't calm. The goal is functional.", logPrompt: "Did you run the cycle? Did you enter? What did your body do when you entered?", metric: "Did you regulate before contact and then act?" },
      { day: 4, title: "Mid-Contact Awareness", phase: "B", objective: "Find your spike signature.", content: "Same pre-contact cycle. Now add internal monitoring during the interaction. You're not trying to fix anything yet.\n\nYou're looking for your spike signature — the specific physical pattern your body runs when state starts to break. It's always physical first: jaw clench, chest tightness, tunnel vision, breathing halt, voice pitch rising. Everyone has one. Most people have never named it.\n\nToday's job: catch it firing and name the physical pattern exactly. Not \"I felt anxious\" — that's an interpretation. The signature is what your body actually does.", logPrompt: "What's your spike signature? When did it fire? What was happening in the interaction at that moment?", metric: "Can you name your spike signature?" },
      { day: 5, title: "First MIRP Dry Run", phase: "B", objective: "Run MIRP live for the first time.", content: "Deliberately enter a low-stakes social interaction. When you notice your spike signature fire — and it will — run MIRP live.\n\nMIRP is a four-step mid-interaction reset protocol. It runs in under 12 seconds:\n\n1. NOTICE — name the spike internally. \"There it is.\" Don't act on it yet.\n2. DOWNSHIFT — one A52 cycle: 5-second inhale, 5-second exhale, 2-second hold. Shoulders down. Jaw loose.\n3. ANCHOR — what is literally happening right now? Not what went wrong — what is present. The room, the person, the actual moment.\n4. MOVE — one simple question or observation. No performance. No over-explanation.\n\nThe interaction quality doesn't matter. The protocol execution does.", logPrompt: "Did you catch the spike, run the protocol, and stay in? What happened at each MIRP step?", metric: "Did you run MIRP when the spike fired — not after, through it?" },
      { day: 6, title: "Sustained Regulation Rep", phase: "C", objective: "Full loop execution.", content: "Enter a real interaction — not manufactured low-stakes, a real one in your actual life.\n\nRun pre-contact A52. Monitor state throughout. If MIRP is needed, fire it.\n\nNew variable: after the interaction, run the full Post-Rep Check.\n• Did I act?\n• Did I stay composed?\n• Did I read correctly?\n• Did I overstay?", logPrompt: "Post-Rep Check answers. The operating loop is: Assess → Regulate → Decide → Enter → Build → Calibrate → Advance or Exit → Review → Update. What connected between State regulation and the steps that came after it today?", metric: "Did you run the full loop — regulate, act, monitor, review?" },
      { day: 7, title: "System Test", phase: "C", objective: "Prove State is installed, not just understood.", content: "Two reps minimum. Different contexts if possible. Full protocol: pre-contact regulation, internal monitoring, MIRP on detection, post-rep review after each.\n\nAt end of day, answer one question honestly:\n\nIs my nervous system still running the show, or am I starting to run it?", logPrompt: "Two reps documented. For each: what happened, did MIRP fire, how did you exit? Final answer: who's running the show?", metric: "At least one rep where you caught a spike, ran MIRP, stayed in, and executed a clean exit." },
    ],
    gate: "Did you complete a rep where you caught the spike, ran MIRP, stayed in, and executed a clean exit?",
  },
  {
    id: "identity", number: 2, title: "Identity & Foundation", impediment: "Identity Drift",
    subtitle: "Your behavior is being driven by external approval, not internal authority.", engine: "Engine 1",
    color: "#4A9EDB", colorDim: "#091520", colorBorder: "#0D2D42",
    phases: [
      { name: "Anchor Installation", days: [1, 2] },
      { name: "Anti-Validation Training", days: [3, 4, 5] },
      { name: "Identity Stability Under Pressure", days: [6, 7] },
    ],
    days: [
      { day: 1, title: "Identity Audit", phase: "A", objective: "Build the identity statement that holds under pressure.", content: "Most behavioral breakdown under pressure isn't a state problem — it's an identity problem. When you don't have a stable internal reference point, your behavior starts calibrating to whoever's in front of you. You perform for the room instead of operating from yourself.\n\nThe Identity Anchor is a single statement that defines who you are independent of how an interaction resolves. It doesn't change based on their reaction. It doesn't depend on a good outcome. It's the fixed point everything else runs on.\n\nBuild yours by answering three questions in writing — not in your head.\n\n1. What do you do, and what does it signal about your competence?\n2. What do you value that doesn't change based on who's in front of you?\n3. What's your pattern under pressure — do you chase approval, withdraw, or perform?\n\nThen write the Identity Anchor Statement:\n\"I am [role/competence] who [core value] — and whether this interaction goes well does not change that.\"", logPrompt: "Your Identity Anchor Statement. The three answers that built it.", metric: "Is the statement written and specific — not generic?" },
      { day: 2, title: "Pressure Test the Anchor", phase: "A", objective: "Map the Identity fault line.", content: "Put the statement somewhere you'll see it. Enter your normal day and notice — when does it feel true and when does it feel like words?\n\nThe gap between those two moments is your Identity fault line. That's where your behavior starts shifting based on external feedback.", logPrompt: "When did the anchor stop feeling true? What triggered the Shift? Who was in front of you? What did you want from them?", metric: "Can you identify the exact moment the anchor weakened?" },
      { day: 3, title: "The Withhold Rep", phase: "B", objective: "Break the validation-as-currency habit.", content: "Enter a normal social interaction. One rule: no compliments to relieve tension. Zero.\n\nIf you feel the urge to say something flattering to smooth the moment, that's data — notice it, don't act on it.\n\nYou're training the difference between validation as genuine expression and validation as anxiety management.", logPrompt: "Did the urge fire? When? What were you actually trying to accomplish — connection, or tension relief?", metric: "Did you withhold validation when the urge to smooth fired?" },
      { day: 4, title: "Pace Lock Under Green Signal", phase: "B", objective: "Hold steady when it's working.", content: "Pace Lock: maintaining the same energy, tempo, and investment level you had before a strong signal appeared. Not pulling back. Not escalating. The same pace, held deliberately under the pressure of interest.\n\nEnter an interaction where interest is present. When the Green signal hits, your one job: maintain the same pace, tone, and energy you had before the signal arrived.\n\nNo escalation. No spike. No sudden increase in investment. Hold steady when it's working.", logPrompt: "Did you hold pace? If you spiked, identify the exact moment. What did your body do? What did you say that you wouldn't have said thirty seconds earlier?", metric: "Did you maintain baseline energy when positive signals appeared?" },
      { day: 5, title: "Exchange vs. Give", phase: "B", objective: "Validation only as exchange for demonstrated investment.", content: "Today you can use validation — but only as an exchange for demonstrated investment.\n\nSomeone shares something real? Match it. Someone is investing genuine energy? Acknowledge it.\n\nBut if you're giving a compliment and no one earned it — that's the old pattern running. The Anti-Validation Rule isn't \"never be warm.\" It's \"never use warmth to manage your own anxiety.\"", logPrompt: "Every compliment you gave today — was it earned or was it tension relief? Be honest.", metric: "Can you distinguish earned validation from anxiety-driven validation?" },
      { day: 6, title: "Full Loop With Identity Monitoring", phase: "C", objective: "Maintain the same identity from entry to exit.", content: "Real interaction. Run pre-contact A52. Enter with your Identity Anchor active. Monitor throughout for the Shift — the moment where who you are starts bending toward who you think they want.\n\nIf you catch it, don't correct with performance. Correct with a pause. One breath. Return to the anchor. Continue at baseline.", logPrompt: "Full Post-Rep Check plus: Did I stay the same person from entry to exit?", metric: "Did you catch the Shift and correct it without performing?" },
      { day: 7, title: "Outcome Independence Test", phase: "C", objective: "Identity stability when things go sideways.", content: "Two reps minimum. At least one should be an interaction that doesn't go the way you want.\n\nIdentity stability isn't proven when things go well — it's proven when things go sideways and your behavior doesn't degrade.\n\nDid you exit clean? Did you maintain composure? Did you avoid the post-rejection spiral?", logPrompt: "When it didn't go well, did I stay who I am? Or did I start negotiating with myself about what I should have been?", metric: "Did you maintain identity through a negative outcome without degrading?" },
    ],
    gate: "Did you maintain the same identity from entry to exit — including an interaction that didn't resolve in your favor — without shifting to chase approval or recover ego?",
  },
  {
    id: "decision", number: 3, title: "Decision Engine", impediment: "Decision Paralysis",
    subtitle: "Your breakdown occurs before action — not during it.", engine: "Engine 3",
    color: "#9B6FDB", colorDim: "#120D1C", colorBorder: "#261840",
    phases: [
      { name: "Pattern Exposure", days: [1, 2] },
      { name: "If-Then Installation", days: [3, 4, 5] },
      { name: "Decision Automaticity", days: [6, 7] },
    ],
    days: [
      { day: 1, title: "The Hesitation Audit", phase: "A", objective: "Make the avoidance-as-thinking pattern visible.", content: "Decision breakdown doesn't feel like fear. It feels like thinking. Your brain generates reasons — good ones — for why this specific moment isn't quite right. Too early. Not calibrated yet. She looks busy. Next time.\n\nThat internal narration is your override script. It's the specific language your brain uses to close windows before you move. It's not wisdom — it's avoidance dressed as strategy.\n\nToday's job is to make it visible before you name it.\n\nCarry a simple log. Every time you see a social opening and don't take it, write one line: what the opening was, what your brain told you, and whether you moved.\n\nNo judgment. No correction. You're building the data set.", logPrompt: "How many openings did you see? How many did you take? What's the ratio?", metric: "Did you track honestly — every opening, every decision?" },
      { day: 2, title: "Name the Override Script", phase: "A", objective: "Identify the exact language your brain uses to stop you.", content: "Review yesterday's log. Find the recurring excuse. It's almost always one of four:\n\n• \"Not the right time\"\n• \"She looks busy\"\n• \"I'll do it next time\"\n• \"I need to be in a better state first\"\n\nWrite down your specific override script. The exact language your brain uses.", logPrompt: "What's your override script? Write it verbatim. How many times did it run yesterday?", metric: "Can you name your script on sight?" },
      { day: 3, title: "The 3-Second Rule — First Real-World Test", phase: "B", objective: "Replace deliberation with pre-loaded triggers.", content: "One rule today: when you see a valid opening, you have three seconds. Not three seconds to decide — three seconds to move.\n\nRun pre-contact A52. Identify your override script when it fires. Then: 3... 2... 1... move.\n\nYou need one rep today. One. The quality of the interaction is irrelevant.", logPrompt: "Did you fire? If not, what script overrode you? If yes — what happened in your body during those three seconds?", metric: "Did you move within the 3-second window at least once?" },
      { day: 4, title: "Satisficing Under Pressure", phase: "B", objective: "Stop optimizing. Start moving.", content: "Satisfice: a decision-making strategy where you act on the first option that meets your minimum criteria rather than scanning for the optimal one. The word combines satisfy and suffice. In this system it means: first valid opening that clears the threshold — move. Not the best opening. Not after three more scans.\n\nTwo reps minimum. You are not allowed to optimize your entry. No waiting for the perfect moment. No scanning for a better target. No rehearsing.\n\nSatisfice — take the first action that clears the minimum threshold:\n1. Opening exists\n2. Engagement is socially appropriate\n3. You're regulated enough to function\n\nIf those three are met, you go.", logPrompt: "Did you satisfice or did you catch yourself optimizing? What did the optimization sound like?", metric: "Did you act on the first valid opening without optimizing?" },
      { day: 5, title: "Multi-Rep Volume Day", phase: "B", objective: "Prove the bottleneck was never ability.", content: "Three reps minimum. Different contexts if available. The 3-second trigger is the default. The override script is identified and rejected on detection.\n\nIf the bottleneck was ability — if you genuinely lacked the skill — doing more reps would expose that. You would fail harder as the volume increased. But the bottleneck isn't ability. It's hesitation. Volume proves that.\n\nYou are only answering one question: Do I move?\n\nThe answer is pre-loaded. If opening exists → move within three seconds.", logPrompt: "Total reps attempted. Total reps fired. Total scripts that tried to run. Action-to-opening ratio: how many times did you move vs. how many openings you saw. Compare that ratio to Day 1.", metric: "Is the action-to-opening ratio improving from Day 1?" },
      { day: 6, title: "Full Loop Integration", phase: "C", objective: "Three engines running simultaneously.", content: "Real interactions, full protocol stack.\n\n• Pre-contact A52 (State)\n• Identity Anchor active (Identity)\n• 3-second trigger loaded (Decision)\n\nEnter, build, calibrate, advance or exit — the full operating loop.", logPrompt: "Full Post-Rep Check plus: Did I move within the window, or did the script try to run? Is the trigger starting to feel automatic?", metric: "Did the 3-second trigger fire without conscious loading?" },
      { day: 7, title: "The Missed Window Accountability Test", phase: "C", objective: "Decision is no longer a bottleneck.", content: "Today is a full real-world test. Normal day. Normal life. Every social opening is a data point.\n\nThe override script — the internal narration your brain uses to justify not moving — may try to run today. Your directive: catch it before it closes a window.\n\nAt end of day, answer one question:\n\n\"Did I let any window close today because my brain convinced me it wasn't the right time?\"\n\nIf yes — identify which script ran.\nIf no — and you're being honest — Decision is installed.", logPrompt: "Total windows seen. Total windows acted on. Total scripts fired and overridden. Compare to Day 1 ratio.", metric: "Did you act on every valid opening without the override script winning?" },
    ],
    gate: "Did you complete a day where you acted on every valid opening without the override script winning?",
  },
  {
    id: "calibration", number: 4, title: "Signal Calibration", impediment: "Calibration Breakdown",
    subtitle: "You're engaging. You're not reading or adjusting correctly.", engine: "Engine 6",
    color: "#4DB87A", colorDim: "#091410", colorBorder: "#0D3020",
    phases: [
      { name: "Bias Calibration", days: [1, 2] },
      { name: "Live Signal Reading", days: [3, 4, 5] },
      { name: "Advancement & Exit Timing", days: [6, 7] },
    ],
    days: [
      { day: 1, title: "The Inflation Audit", phase: "A", objective: "Accept the overperception bias as neurological fact.", content: "The inflation pattern is a systematic error in signal reading: consistently interpreting social signals as more positive than they actually are. Friendliness read as attraction. Politeness read as interest. A warm interaction read as a green light.\n\nThis is documented neuroscience — not a personal flaw. The brain's social reward system inflates ambiguous signals toward the positive. The inflation pattern is the gap between what you read and what was actually there. This module corrects that gap.\n\nReview your last five social interactions from memory. For each one:\n\n1. What did you read as the signal?\n2. What was the actual outcome?\n\nWhere did your read and reality diverge? That gap is your inflation baseline.", logPrompt: "For each interaction: the read vs. the result. Where did you inflate? Where were you accurate?", metric: "Can you identify your inflation pattern?" },
      { day: 2, title: "Signal Vocabulary Installation", phase: "A", objective: "Load the Green/Yellow/Red framework as recognition patterns.", content: "Signal calibration requires a shared vocabulary. Without it, you're reading emotion instead of evidence — which is how overperception bias operates.\n\nLearn these three signal clusters cold. They are observable behaviors, not feelings.\n\nGREEN — genuine investment: Sustained animated eye contact. Body orientation tracking you throughout the interaction. Re-engagement after pauses — they bring it back. Decreasing behavioral variability as the conversation narrows toward you. Increasing signal frequency over time.\n\nYELLOW — ambiguous or partial investment: Short answers but not closed off. Polite but not initiating. Reactive to your input but not generating their own. Maintaining proximity without leaning in.\n\nRED — disengagement: Body turned away or angled toward an exit. One-word responses. No re-engagement after pauses — they let it die. Vague future references (\"we should catch up sometime\"). Reduced eye contact at key moments.\n\nCommit these to memory. Tomorrow you read without being personally invested. Today you install the vocabulary.", logPrompt: "Can you recite the signal clusters without looking? Write them from memory.", metric: "Are the signal clusters loaded and recallable?" },
      { day: 3, title: "Observation-Only Rep", phase: "B", objective: "Read signals without personal investment bias.", content: "Enter a social environment. Do not engage. Watch three separate interactions between other people.\n\nPractice identifying Green, Yellow, and Red signal clusters from the outside. This removes your investment bias from the equation.\n\nYou can read signals accurately when you have no stake. That's the baseline.", logPrompt: "Three observations. Signal reads for each. What pattern told you it was Green, Yellow, or Red?", metric: "Did you correctly identify signal clusters in interactions that didn't involve you?" },
      { day: 4, title: "Live Read With Discount", phase: "B", objective: "Correct for the overperception bias in real time.", content: "Enter a real interaction running the full protocol stack — meaning all three prior engines active simultaneously: one A52 cycle before entry (State), your Identity Anchor statement recalled (Identity), and the 3-second trigger loaded (Decision).\n\nNew variable: whatever interest level you read, discount it one notch.\n\nGreen → operate as strong Yellow\nYellow → operate as soft Red\nRed → exit immediately\n\nYou're not being pessimistic — you're correcting for documented neurological bias.", logPrompt: "What did you read? What did you discount to? What was the actual outcome? Was the discounted read more accurate?", metric: "Was the discounted read closer to reality than your initial read?" },
      { day: 5, title: "The Yellow Test", phase: "B", objective: "Know when to push once and when to leave.", content: "Stay in a Yellow-signal interaction long enough to test once. One low-stakes direct invitation or one clear question that requires investment to answer.\n\nIf signal upgrades to Green → continue.\nIf stays Yellow or drops to Red → exit clean, immediately.\n\nNo second test. One test. One read. Then decide.", logPrompt: "What was the Yellow signal? What test did you run? What happened? Did you honor the result?", metric: "Did you test once and honor the result — no second chances?" },
      { day: 6, title: "Advance Timing Rep", phase: "C", objective: "Calibrate the transition from conversation to logistics.", content: "Clustered evidence: three or more Green signals present inside a single interaction window. Not one strong signal. Not signals spread across multiple days. Three observable Green behaviors — sustained eye contact, body orientation tracking you, re-engagement after pauses — occurring together in the same interaction.\n\nReal interaction, full stack. When signals cluster — and they must cluster, not just flash — run the Macro-Advance.\n\nMove to specific, low-pressure logistics. Not \"we should hang out sometime.\" A specific invitation with a specific time.\n\nYou advance when mutual investment is present and increasing. Not when you feel ready.", logPrompt: "Did you advance? Was it earned by signal evidence or driven by anxiety? How do you know?", metric: "Did you advance on clustered evidence, not feeling?" },
      { day: 7, title: "The Clean Exit Test", phase: "C", objective: "Exit quality reveals calibration quality.", content: "Two reps minimum. At least one must end in an exit.\n\nThe exit metric:\n• Did you leave at a high or neutral point?\n• Did you leave before value decayed?\n• Did you leave without desperation, over-explaining, or lingering?\n\nA clean exit is a successful rep regardless of whether advancement happened.", logPrompt: "Full Post-Rep Check plus: Did I exit at the right time? How do I know?", metric: "Did you exit cleanly based on signal evidence?" },
    ],
    gate: "Did you accurately read signal clusters, advance only on earned evidence, and exit cleanly when signals indicated exit?",
  },
];

const OPERATING_CONTEXT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("context")==="professional" ? "professional" : "social";
const PROFESSIONAL = OPERATING_CONTEXT==="professional";
const PROFESSIONAL_DAYS = {"state": [["Baseline regulation", "Try a comfortable pause and ordinary breathing before routine work. Stop if uncomfortable.", "What did you notice before and after?"], ["Observe tension", "Notice physical changes in a routine interaction without judging yourself.", "What changed and when?"], ["Low-pressure preparation", "Before a routine meeting, prepare one useful contribution and take a brief pause.", "What did you prepare and actually do?"], ["Name pressure signature", "Describe your earliest observable signs of pressure in a workplace scenario.", "What is your pressure signature?"], ["Practice a reset", "When pressure rises, briefly pause, breathe comfortably, or request time if appropriate.", "What did you notice and how did you respond?"], ["Full practice loop", "Prepare, notice pressure, reset if needed, contribute appropriately and close.", "What happened at each stage?"], ["Review two practice reps", "Log two appropriate interactions, including one where you noticed pressure and reset if needed. If none occurred, retry rather than invent a rep.", "Describe your two reps and any reset."]], "identity": [["Professional identity anchor", "Write a short statement of the values and commitments you control at work.", "What is your identity anchor?"], ["Map approval seeking", "Review a moment of praise or criticism; note where your behavior changed unnecessarily.", "What changed and why?"], ["Sustain baseline", "Complete a routine interaction without overpromising or seeking unnecessary approval.", "What did you do and what was agreed?"], ["Hold the anchor", "In a disagreement, stay respectful and respond to the substance of feedback.", "Where did your anchor help?"], ["Feedback practice", "Request or receive appropriate feedback and distinguish useful substance from approval seeking.", "What feedback did you act on?"], ["Full practice loop", "Prepare your anchor, contribute, listen, and close within your responsibilities.", "What remained consistent?"], ["Review challenge", "Log two interactions, including a challenge or unfavorable outcome if one naturally arises.", "What happened, what changed, and what remained grounded?"]], "decision": [["Opportunity audit", "Review appropriate opportunities to contribute. Distinguish avoidance from legitimate deferral.", "Which opportunities did you act on or defer, and why?"], ["Name delay narrative", "Identify recurring language that rationalizes avoidable delay.", "What exact narrative do you notice?"], ["Take one action", "Choose one low-risk authorized action after checking preparation and timing.", "What did you choose and why?"], ["Sufficient preparation", "Choose an appropriate opportunity once required preparation is complete. Do not bypass reviews or permissions.", "What made it appropriate to act or defer?"], ["Practice multiple decisions", "Practice more than one low-risk decision where appropriate. Respect others and required approvals.", "What choices did you make?"], ["Integrate and review", "Prepare, act or deliberately defer, then review your decision.", "What happened and what did you learn?"], ["Opportunity accountability", "Count only valid, appropriate, authorized opportunities with necessary preparation completed. Record how many you acted on and why any were deferred. If none occurred, retry.", "Describe your valid opportunities, actions and deferrals."]], "calibration": [["Assumptions audit", "Review assumptions versus explicit workplace feedback.", "What did you observe rather than assume?"], ["Define evidence", "Distinguish explicit agreement, ambiguity and explicit concern.", "What evidence supports each interpretation?"], ["Observe without judging", "Observe a neutral meeting and distinguish behavior from inferred motives.", "What was explicitly stated?"], ["Clarify ambiguity", "Ask a neutral question when alignment is unclear.", "What was clarified?"], ["Respectful clarification test", "Use one respectful clarification in an appropriate interaction. Do not treat silence as agreement.", "What was stated, what remained unknown?"], ["Confirm next steps", "Seek explicit agreement on next steps or acknowledge unresolved points.", "What was confirmed and by whom?"], ["Review understanding", "Log two interactions, including a clean close or explicit handoff where appropriate.", "What was confirmed and how did you close?"]]};
const PROFESSIONAL_GATES={state:"Did you complete a practice interaction where you noticed pressure, used a manageable reset and closed appropriately?",identity:"Did you maintain your professional anchor through feedback or disagreement?",decision:"Did you act on every valid, appropriate, authorized opportunity counted today?",calibration:"Did you distinguish observable evidence from assumptions and confirm or clearly close the interaction?"};
const MODULES=PROFESSIONAL?SOCIAL_MODULES.map(m=>({...m,subtitle:"Practice and reflect in workplace situations.",gate:PROFESSIONAL_GATES[m.id],days:m.days.map((d,i)=>{const [title,content,logPrompt]=PROFESSIONAL_DAYS[m.id][i];return {...d,title,objective:content,content,logPrompt,metric:"Record what happened, what you observed, and your next decision.",mirpIntro:false};})})):SOCIAL_MODULES;
const C = { 
  bg: "#0D0F14", 
  surface: "#13161D", 
  surface2: "#1A1E28", 
  border: "#252A36", 
  text: "#F0F2F8", 
  muted: "#9BA3B5", 
  dim: "#9BA3B5", 
  gold: "#C9A84C", 
  done: "#4DB87A", 
  doneDim: "#091410", 
  doneBorder: "#0D3020",
};

const SOCIAL_SYNTHESIS_CONFIG = {
  state: {
    keyDayIndex: 3,
    keyLabel: "What you named on Day 4",
    keyDescriptor: "Your spike signature",
    direction: "Your spike signature is now named. The next module tests whether your identity holds under that activation.",
    installedCapability: "You can now detect and move through activation instead of waiting for it to pass.",
    verdictStatement: "Seven days ago you didn't have a name for what your body does under pressure. Now you do. That's not small — that's the entire foundation the rest of this system runs on.",
  },
  identity: {
    keyDayIndex: 0,
    keyLabel: "What you wrote on Day 1",
    keyDescriptor: "Your identity anchor",
    direction: "Your identity anchor is installed. The next module tests whether you act from it before your override script runs.",
    installedCapability: "You now have an identity anchor that holds when interest is high and approval is available.",
    verdictStatement: "Seven days ago your behavior was being calibrated by their reaction. Now you have an internal reference point that doesn't move. That's the difference between performing and operating.",
  },
  decision: {
    keyDayIndex: 1,
    keyLabel: "What you named on Day 2",
    keyDescriptor: "Your override script",
    direction: "Your trigger is loaded. The next module tests whether you can read accurately enough to know when to fire it.",
    installedCapability: "You now move on pre-loaded triggers instead of in-the-moment deliberation.",
    verdictStatement: "Seven days ago the window would close before you moved. Now the decision is made before you arrive. That's the only change that matters — and you made it.",
  },
  calibration: {
    keyDayIndex: 4,
    keyLabel: "What you tested on Day 5",
    keyDescriptor: "Your live signal read",
    direction: "All four engines are installed. From here, the work is maintenance, not installation.",
    installedCapability: "You now read signal patterns instead of moments — and you act on evidence, not hope.",
    verdictStatement: "Four modules. Twenty-eight days. You came in with a breakdown point and you're leaving with an operating system. The system doesn't end here — this is where it runs on its own.",
  },
};

const SYNTHESIS_CONFIG=PROFESSIONAL?Object.fromEntries(Object.entries(SOCIAL_SYNTHESIS_CONFIG).map(([k,v])=>[k,{...v,direction:"Review your notes and continue personal practice.",installedCapability:"Practice recorded; improvement is not independently verified.",verdictStatement:"Use your self-reported practice notes to decide what to work on next."}])):SOCIAL_SYNTHESIS_CONFIG;
const REFERENCE_CARD_CONFIG = PROFESSIONAL ? {
  state: {
    label: "Pressure Signature",
    dayIndex: 3,
    color: "#E8833A",
    colorDim: "#1C1209",
    colorBorder: "#3D2810",
    description: "What you notice under workplace pressure",
  },
  identity: {
    label: "Identity Anchor",
    dayIndex: 0,
    color: "#4A9EDB",
    colorDim: "#091520",
    colorBorder: "#0D2D42",
    description: "The professional commitments you control",
  },
  decision: {
    label: "Delay Narrative",
    dayIndex: 1,
    color: "#9B6FDB",
    colorDim: "#120D1C",
    colorBorder: "#261840",
    description: "The language that postpones appropriate action",
  },
  calibration: {
    label: "Evidence Read",
    dayIndex: 4,
    color: "#4DB87A",
    colorDim: "#091410",
    colorBorder: "#0D3020",
    description: "Where assumptions replaced explicit agreement",
  },
} : {
  state: {
    label: "Spike Signature",
    dayIndex: 3,
    color: "#E8833A",
    colorDim: "#1C1209",
    colorBorder: "#3D2810",
    description: "What your body does under pressure",
  },
  identity: {
    label: "Identity Anchor",
    dayIndex: 0,
    color: "#4A9EDB",
    colorDim: "#091520",
    colorBorder: "#0D2D42",
    description: "Who you are independent of outcome",
  },
  decision: {
    label: "Override Script",
    dayIndex: 1,
    color: "#9B6FDB",
    colorDim: "#120D1C",
    colorBorder: "#261840",
    description: "The exact language that stops you",
  },
  calibration: {
    label: "Signal Read",
    dayIndex: 4,
    color: "#4DB87A",
    colorDim: "#091410",
    colorBorder: "#0D3020",
    description: "Where your reads have been off",
  },
};

// ── SYSTEM PRESENCE MESSAGES ──────────────────────────────────
const SOCIAL_PRESENCE_MESSAGES = {
  state: [
    "You're not trying to feel calmer today. You're teaching your body a repeatable baseline. Whether it works or not is irrelevant. Run the cycle.",
    "If you can't notice state shifts when nothing is at stake, you will miss them when it matters. Today is about noticing, not correcting.",
    "One cycle before entry. Not ten minutes. Not optimization. Regulation happens before contact or not at all.",
    "Today you're hunting for your spike signature. When it fires, don't fix it. Name it.",
    "MIRP must run during the spike, not after. Post-event awareness doesn't count.",
    "This is a real interaction. Manufactured reps don't install the system.",
    "You're not proving calm. You're proving recoverability. Catch, downshift, stay in, exit clean.",
  ],
  identity: [
    "Write this down. If it stays in your head, it won't hold under pressure.",
    "The exact moment the anchor weakens is the data. Don't smooth it. Locate it.",
    "Today is abstinence from validation — no compliments to relieve tension, no smoothing the moment. Warmth comes back later. Right now you're isolating the habit.",
    "Interest is not a cue to escalate. Hold the same pace you had before it appeared.",
    "Validation today is currency, not comfort. If no one invested, nothing is owed.",
    "Correct with a pause, not performance. If you have to prove, the anchor slipped.",
    "Identity stability is proven when the room doesn't reward you.",
  ],
  decision: [
    "Every opening you don't take counts. Avoidance dressed as thinking is still avoidance.",
    "Find the exact sentence your brain uses. Once named, the script loses leverage.",
    "Three seconds is not time to decide. It's the window before the script closes it.",
    "First valid opening. No scanning. No rehearsing. Move.",
    "Today removes doubt. If the bottleneck was ability — if you genuinely lacked the skill — doing more reps would expose that. You would fail harder as volume increased. But the bottleneck isn't ability. It's hesitation. Volume proves that.",
    "All three behavioral systems run today simultaneously — State regulation, Identity anchor, Decision trigger. If any one breaks down, the full loop breaks with it.",
    "Be precise. Which window closed because the script ran?",
  ],
  calibration: [
    "You are not broken. You're biased. Today isolates the distortion.",
    "If you can't name the signals, you will read emotion instead of evidence.",
    "No investment today. Accuracy improves when your ego is idle.",
    "Whatever you read, discount it once. This corrects for overperception.",
    "One test. One read. Then act or exit. Running a second test isn't persistence — it's forcing an outcome that the signal didn't authorize.",
    "Advance when signals cluster — not when you feel ready.",
    "Exit quality reveals calibration quality. Staying too long is misread data.",
  ],
};

const PRESENCE_MESSAGES=PROFESSIONAL?Object.fromEntries(Object.entries(PROFESSIONAL_DAYS).map(([k,v])=>[k,v.map(d=>d[1])])):SOCIAL_PRESENCE_MESSAGES;

// ── QUICK LOG REASONS ─────────────────────────────────────────
const QUICK_LOG_REASONS = [
  { id: "busy", label: "Busy day" },
  { id: "no_rep", label: "No rep opportunity" },
  { id: "energy", label: "Energy low" },
  { id: "avoidance", label: "Chose not to rep today" },
];

// ── TRANSFORMATION MILESTONES ─────────────────────────────────
const SOCIAL_TRANSFORMATION_MILESTONES = {
  state: ["Baseline Set", "Sensor Online", "Regulation Before Contact", "Spike Named", "MIRP Live", "Full Loop", "System Test"],
  identity: ["Anchor Written", "Fault Line Mapped", "Habit Isolated", "Pace Locked", "Validation Rewired", "Loop Monitored", "Identity Stable"],
  decision: ["Avoidance Mapped", "Script Named", "Trigger Fired", "Satisficing Active", "Volume Proven", "Full Loop", "Window Accountable"],
  calibration: ["Bias Accepted", "Vocabulary Installed", "Investment Removed", "Discount Applied", "Yellow Tested", "Advance Timed", "Exit Clean"],
};

const TRANSFORMATION_MILESTONES=PROFESSIONAL?Object.fromEntries(Object.entries(PROFESSIONAL_DAYS).map(([k,v])=>[k,v.map(d=>d[0])])):SOCIAL_TRANSFORMATION_MILESTONES;

// ── GHOST LOG / RESUME LOGIC ──────────────────────────────────
function getDaysSinceLastActivity(moduleId) {
  const state = loadState();
  if (!state || !state.modules || !state.modules[moduleId]) return 0;
  const m = state.modules[moduleId];
  const lastActivity = m.lastActivityDate;
  if (!lastActivity) return 0;
  const diff = Date.now() - new Date(lastActivity).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function saveLastActivity(moduleId) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (!state.modules) state.modules = {};
  if (!state.modules[moduleId]) state.modules[moduleId] = { completedDays: [], logs: {} };
  state.modules[moduleId].lastActivityDate = new Date().toISOString();
  saveState(state);
}

function getResumeMessage(daysSince, dayIndex) {
  if (daysSince === 0) return null;
  if (daysSince <= 7) return `You paused for ${daysSince} day${daysSince > 1 ? "s" : ""}. Your logs are below. Resume when ready.`;
  if (daysSince <= 21) return `You've been away for ${daysSince} days. Read your last log before continuing. The arc is still intact.`;
  return null; // 21+ triggers hard reset — handled in ModuleView
}

// ── QUICK LOG STORAGE ─────────────────────────────────────────
function loadQuickLogCount(moduleId) {
  const state = loadState();
  if (!state || !state.modules || !state.modules[moduleId]) return 0;
  return state.modules[moduleId].quickLogCount || 0;
}

function saveQuickLogCount(moduleId, count) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (!state.modules) state.modules = {};
  if (!state.modules[moduleId]) state.modules[moduleId] = { completedDays: [], logs: {} };
  state.modules[moduleId].quickLogCount = count;
  saveState(state);
}

// ── MICRO CHECK-IN STORAGE ────────────────────────────────────
function saveMicroCheckin(moduleId, word) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (!state.modules) state.modules = {};
  if (!state.modules[moduleId]) state.modules[moduleId] = { completedDays: [], logs: {} };
  if (!state.modules[moduleId].microCheckins) state.modules[moduleId].microCheckins = [];
  state.modules[moduleId].microCheckins.push({ word, date: new Date().toISOString() });
  saveState(state);
}

const STORAGE_KEY = PROFESSIONAL ? "hspos_phase2_professional_v1" : "hspos_phase2_v1";
const VALID_MODULES = ["state", "identity", "decision", "calibration"];
const PORTFOLIO_RELEASE = typeof window !== "undefined" && (
  window.location.hostname === "hspos-phase2-git-portfolio-blessdachild-2816s-projects.vercel.app" ||
  ((window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && new URLSearchParams(window.location.search).get("portfolio") === "1")
);

function getModuleFromUrl() {
  if (typeof window === "undefined") return "state";
  const params = new URLSearchParams(window.location.search);
  const moduleFromUrl = params.get("module");
  if (VALID_MODULES.includes(moduleFromUrl)) return moduleFromUrl;
  // Fall back to active module from saved state
  const state = loadState();
  if (state && state.primaryModule && VALID_MODULES.includes(state.primaryModule)) {
    return state.primaryModule;
  }
  return "state";
}

function ensureJourneyState() {
  const inspected = inspectPhase2Storage();
  if (inspected.status === "corrupt") {
    phase2StorageBlocked = true;
    return { modules: {}, completedModules: [], diagnostic: { primaryModule: "state", assignedModules: ["state"] }, storageCorrupt: true };
  }
  const state = inspected.state || { modules: {}, completedModules: [] };
  const params = new URLSearchParams(window.location.search);
  const urlModule = params.get("module");
  const assignedFromUrl = VALID_MODULES.includes(urlModule) ? urlModule : null;
  const savedPrimary = VALID_MODULES.includes(state.diagnostic?.primaryModule) ? state.diagnostic.primaryModule : null;
  const legacyPrimary = VALID_MODULES.includes(state.primaryModule) ? state.primaryModule : null;
  const primaryModule = assignedFromUrl || savedPrimary || legacyPrimary || "state";
  const assignedModules = assignedFromUrl
    ? [assignedFromUrl]
    : Array.isArray(state.diagnostic?.assignedModules) && state.diagnostic.assignedModules.length
      ? state.diagnostic.assignedModules.filter(id => VALID_MODULES.includes(id))
      : [primaryModule];
  const migrated = {
    ...state,
    schemaVersion: 2,
    modules: state.modules || {},
    completedModules: Array.isArray(state.completedModules) ? state.completedModules : [],
    diagnostic: { ...(state.diagnostic || {}), primaryModule, assignedModules, source: state.diagnostic?.source || (assignedFromUrl ? "phase1" : "legacy") },
    navigation: { ...(state.navigation || {}), activeModule: primaryModule, lastVisitedModule: state.navigation?.lastVisitedModule || primaryModule },
    primaryModule,
  };
  saveState(migrated);
  return migrated;
}

function getAssignedPrimaryModule() {
  const state = loadState();
  return state?.diagnostic?.primaryModule || state?.primaryModule || "state";
}

let phase2StorageBlocked = false;

function inspectPhase2Storage() {
  try {
    const raw = typeof window !== "undefined" && window.localStorage
      ? window.localStorage.getItem(STORAGE_KEY)
      : null;
    return parsePhase2State(raw);
  } catch (e) {
    return { status: "corrupt", state: null };
  }
}

function loadState() {
  const inspected = inspectPhase2Storage();
  if (inspected.status === "corrupt") {
    phase2StorageBlocked = true;
    return null;
  }
  return inspected.state;
}

function saveState(state) {
  if (phase2StorageBlocked) return;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch (e) {}
}

function loadUserPhone() {
  if (PROFESSIONAL) return null;
  try {
    const state = loadState();
    return (state && state.userPhone) ? state.userPhone : null;
  } catch(e) {
    return null;
  }
}

function saveUserPhone(phone, frequency) {
  try {
    const state = loadState() || { modules: {}, completedModules: [] };
    state.userPhone = phone;
    state.smsFrequency = frequency || "daily";
    saveState(state);
  } catch(e) {}
}

function loadSmsFrequency() {
  try {
    const state = loadState();
    return (state && state.smsFrequency) ? state.smsFrequency : "daily";
  } catch(e) {
    return "daily";
  }
}

async function updateSmsFrequency(frequency) {
  const phone = loadUserPhone();
  if (!phone || PORTFOLIO_RELEASE) return false;
  try {
    await ensureApiSession();
    const res = await fetch("/api/register-phone", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phoneNumber: phone,
        frequency,
        update: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) return false;
    if (data.verificationRequired) return "verify";
    saveUserPhone(phone, frequency);
    return true;
  } catch {
    return false;
  }
}

let paidAccessCode = "";
let accessCodeWaiters = [];

function requestAccessCode(detail = {}) {
  return new Promise((resolve) => {
    accessCodeWaiters.push(resolve);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("hspos-access-required", { detail }));
    }
  });
}

function submitAccessCode(code) {
  paidAccessCode = String(code || "").trim();
  const waiters = accessCodeWaiters;
  accessCodeWaiters = [];
  waiters.forEach((resolve) => resolve(paidAccessCode));
}

async function ensureApiSession() {
  const response = await fetch("/api/session", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(paidAccessCode ? { accessCode: paidAccessCode } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && data.accessRequired) {
    paidAccessCode = "";
    const entered = await requestAccessCode({ error: data.error || "Invite code required.", expired: data.expired === true, invalid: data.invalid === true });
    if (!entered) throw new Error(data.error || "Invite code required.");
    return ensureApiSession();
  }
  if (!response.ok) throw new Error(data.error || "SMS is unavailable.");
}

function AccessCodeGate() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("Enter the invite code to continue.");
  useEffect(() => {
    const show = (event) => {
      setMessage(event.detail?.error || "Enter the invite code to continue.");
      setOpen(true);
    };
    window.addEventListener("hspos-access-required", show);
    return () => window.removeEventListener("hspos-access-required", show);
  }, []);
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(13,15,20,0.88)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 40, padding: "24px" }}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitAccessCode(code);
          setCode("");
          setOpen(false);
        }}
        style={{ width: "100%", maxWidth: "420px", background: C.surface, border: `2px solid ${C.border}`, padding: "24px" }}
      >
        <label htmlFor="hspos-access-code" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: C.muted, marginBottom: "10px" }}>
          Invite code
        </label>
        <p style={{ color: C.muted, fontSize: "14px", lineHeight: 1.6, marginBottom: "12px" }}>{message}</p>
        <input
          id="hspos-access-code"
          type="password"
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          style={{ width: "100%", background: C.bg, border: `2px solid ${C.border}`, color: C.text, padding: "12px 14px", marginBottom: "16px" }}
        />
        <div style={{ display: "flex", gap: "10px" }}>
          <BtnPrimary type="submit">Continue</BtnPrimary>
          <button type="button" onClick={() => { submitAccessCode(""); setCode(""); setOpen(false); }} style={{ background: "transparent", border: `2px solid ${C.border}`, color: C.muted, padding: "12px 24px", cursor: "pointer" }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

async function updateUserDayIndex(phone, moduleId, dayIndex) {
  if (!phone || PORTFOLIO_RELEASE) return;
  try {
    await ensureApiSession();
    await fetch("/api/register-phone", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phoneNumber: phone,
        moduleId,
        frequency: loadSmsFrequency(),
        dayIndex,
        update: true,
        arcComplete: dayIndex > 6,
      }),
    });
  } catch(e) {}
}

// Decision-count helpers live in hsposLogic.mjs. Counts remain self-reported.

function loadModuleProgress(moduleId) {
  const state = loadState();
  if (!state || !state.modules || !state.modules[moduleId]) {
    return { completedDays: [], logs: {}, decisionEvidence: null };
  }
  const m = state.modules[moduleId];
  return {
    completedDays: Array.isArray(m.completedDays) ? m.completedDays : [],
    logs: (m.logs && typeof m.logs === "object") ? m.logs : {},
    decisionEvidence: validDecisionCounts(m.decisionEvidence) ? m.decisionEvidence : null,
  };
}

function saveModuleProgress(moduleId, completedDays, logs, decisionEvidence) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (!state.modules) state.modules = {};
  const existing = state.modules[moduleId] || {};
  state.modules[moduleId] = { ...existing, completedDays, logs, decisionEvidence };
  saveState(state);
}

function loadCompletedModules() {
  const state = loadState();
  return (state && Array.isArray(state.completedModules)) ? state.completedModules : [];
}

function saveCompletedModules(completedModules) {
  const state = loadState() || { modules: {}, completedModules: [] };
  state.completedModules = completedModules;
  saveState(state);
}

function saveModuleCompletion(moduleId) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (!state.modules) state.modules = {};
  if (!state.modules[moduleId]) state.modules[moduleId] = { completedDays: [], logs: {} };
  state.modules[moduleId].completedAt = new Date().toISOString();
  // Persist the gate result and completion index together. The user can open
  // Phase 3 from the completion screen without ever returning to the dashboard.
  state.completedModules = [...new Set([...(Array.isArray(state.completedModules) ? state.completedModules : []), moduleId])];
  saveState(state);
}

function loadModuleCompletionDate(moduleId) {
  const state = loadState();
  if (!state || !state.modules || !state.modules[moduleId]) return null;
  return state.modules[moduleId].completedAt || null;
}

// Build a reference card for a private, in-browser handoff.
function buildPhase3HandoffPayload(currentModule = null) {
  const cardData = {};
  Object.entries(REFERENCE_CARD_CONFIG).forEach(([moduleId, config]) => {
    cardData[moduleId] = loadModuleLog(moduleId, config.dayIndex) || "";
  });
  // Get the primary module (cluster) from state
  const state = loadState();
  const cluster = state?.diagnostic?.primaryModule || state?.primaryModule || "state";
  const assignedModules = state?.diagnostic?.assignedModules || [cluster];
  const completedModules = [...new Set([
    ...(state?.completedModules || []),
    ...(currentModule ? [currentModule] : []),
  ])].filter(id => assignedModules.includes(id));
  const payload = {
    version: 2,
    context: OPERATING_CONTEXT,
    cluster,
    assignedModules,
    completedModules,
    spikeSignature: assignedModules.includes("state") ? cardData.state || "" : "",
    identityAnchor: assignedModules.includes("identity") ? cardData.identity || "" : "",
    overrideScript: assignedModules.includes("decision") ? cardData.decision || "" : "",
    signalRead: assignedModules.includes("calibration") ? cardData.calibration || "" : "",
  };
  return payload;
}

// Transfer only to the verified Phase 3 origin and the tab opened by this click.
// No journal content is put into a URL or posted to a server.
function openPhase3(currentModule, onStatus) {
  const origin = phase3OriginFor(window.location.origin);
  if (!origin) {
    onStatus("This deployment is not configured for a private automatic transfer. Use the Phase 3 manual setup.");
    return;
  }
  const payload = buildPhase3HandoffPayload(currentModule);
  const target = window.open(phase3HandoffUrl(origin, OPERATING_CONTEXT), "_blank");
  if (!target) {
    onStatus("Your browser blocked the new tab. Allow pop-ups and retry.");
    return;
  }
  let timer;
  function cleanup() {
    window.removeEventListener("message", receive);
    window.clearTimeout(timer);
  }
  function receive(event) {
    if (event.origin !== origin || event.source !== target) return;
    if (event.data?.type === "HS_POS_READY_V3") {
      target.postMessage({ type: "HS_POS_CARD_V3", card: payload }, origin);
    }
    if (event.data?.type === "HS_POS_RECEIVED_V3") {
      cleanup();
      onStatus("Reference card transferred privately. Review it in Phase 3.");
    }
  }
  window.addEventListener("message", receive);
  onStatus("Waiting for Phase 3 to receive your reference card…");
  timer = window.setTimeout(() => {
    cleanup();
    onStatus("Automatic transfer did not complete. Retry, or use the Phase 3 manual setup and your reference card.");
  }, 20000);
}

function loadModuleLog(moduleId, dayIndex) {
  const state = loadState();
  if (!state || !state.modules || !state.modules[moduleId]) return "";
  const logs = state.modules[moduleId].logs;
  if (!logs) return "";
  return logs[dayIndex] || "";
}

function resetModuleProgress(moduleId) {
  const state = loadState() || { modules: {}, completedModules: [] };
  if (state.modules && state.modules[moduleId]) {
    delete state.modules[moduleId];
  }
  if (Array.isArray(state.completedModules)) {
    state.completedModules = state.completedModules.filter(id => id !== moduleId);
  }
  saveState(state);
}

function formatCompletionDate(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch (e) {
    return "";
  }
}

// Button Components
function BtnPrimary({ children, onClick, disabled = false, full = false, type = "button" }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        background: disabled ? C.surface2 : (hover ? C.gold : C.text),
        color: disabled ? C.muted : C.bg,
        border: "none",
        padding: "16px 32px",
        width: full ? "100%" : "auto",
        fontFamily: "'Syne', sans-serif",
        fontSize: "15px",
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        cursor: disabled ? "default" : "pointer",
        transition: "all 0.2s ease",
      }}
    >
      {children}
      <span style={{ fontSize: "18px", transition: "transform 0.2s", transform: hover ? "translateX(4px)" : "none" }}>→</span>
    </button>
  );
}

function BtnSecondary({ children, onClick, full = false, style = {} }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: full ? "100%" : "auto",
        background: "transparent",
        border: `2px solid ${hover ? C.dim : C.border}`,
        color: hover ? C.text : C.muted,
        padding: "12px 24px",
        fontFamily: "'Syne', sans-serif",
        fontSize: "14px",
        fontWeight: 600,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        cursor: "pointer",
        transition: "all 0.2s ease",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// Day Close Screen — separates logging from day completion
const DAY_CLOSE_CONFIG = {
  state: [
    { installed: "Baseline set.", watchFor: "Tomorrow: notice state shifts during normal interactions — no correction, just detection." },
    { installed: "Internal sensor activated.", watchFor: "Tomorrow: you regulate before contact. One cycle, then enter." },
    { installed: "Pre-contact regulation executed.", watchFor: "Tomorrow: stay in longer. You're looking for the spike signature." },
    { installed: "Spike signature identified.", watchFor: "Tomorrow: MIRP runs live. Catch it firing and run the protocol through it." },
    { installed: "MIRP executed live.", watchFor: "Tomorrow: full loop — real interaction, full protocol, post-rep check." },
    { installed: "Full loop executed.", watchFor: "Tomorrow: two reps. Different contexts. Final system test." },
    { installed: "System test complete.", watchFor: "Gate opens now. Evidence, not momentum." },
  ],
  identity: [
    { installed: "Identity anchor written.", watchFor: "Tomorrow: wear it into your day and notice when it stops feeling true." },
    { installed: "Fault line mapped.", watchFor: "Tomorrow: no compliments to relieve tension. Observe the urge." },
    { installed: "Validation habit isolated.", watchFor: "Tomorrow: hold baseline energy when interest appears. No escalation." },
    { installed: "Pace locked under signal.", watchFor: "Tomorrow: validation only as exchange for demonstrated investment." },
    { installed: "Validation rewired.", watchFor: "Tomorrow: full loop with identity monitoring from entry to exit." },
    { installed: "Identity monitored through full loop.", watchFor: "Tomorrow: prove stability when the room stops rewarding you." },
    { installed: "Identity stability proven.", watchFor: "Gate opens now. Evidence, not momentum." },
  ],
  decision: [
    { installed: "Hesitation data collected.", watchFor: "Tomorrow: name the override script — the exact language your brain uses." },
    { installed: "Override script named.", watchFor: "Tomorrow: 3-second trigger. When you see the opening, you have three seconds to move." },
    { installed: "3-second trigger fired.", watchFor: "Tomorrow: satisficing active. First valid opening, no scanning." },
    { installed: "Satisficing installed.", watchFor: "Tomorrow: volume day. Multiple reps. Prove the bottleneck isn't ability." },
    { installed: "Volume proven.", watchFor: "Tomorrow: full loop — all three engines running simultaneously." },
    { installed: "Full loop executed.", watchFor: "Tomorrow: accountability test. Track every window. No excuses." },
    { installed: "Decision accountability logged.", watchFor: "Gate opens now. Evidence, not momentum." },
  ],
  calibration: [
    { installed: "Inflation pattern identified.", watchFor: "Tomorrow: learn the signal vocabulary cold. Green, Yellow, Red — observable behaviors, not feelings." },
    { installed: "Signal vocabulary installed.", watchFor: "Tomorrow: observation-only. Read three interactions you're not in." },
    { installed: "Observation baseline set.", watchFor: "Tomorrow: live read with discount. Whatever you read, drop it one notch." },
    { installed: "Discount applied.", watchFor: "Tomorrow: the Yellow test. Test once. Honor the result. No second chances." },
    { installed: "Yellow test executed.", watchFor: "Tomorrow: advance timing. Cluster required — not a flash." },
    { installed: "Advance timing calibrated.", watchFor: "Tomorrow: clean exit test. Exit quality reveals calibration quality." },
    { installed: "Clean exit logged.", watchFor: "Gate opens now. Evidence, not momentum." },
  ],
};

function DayCloseScreen({ mod, dayIndex, isLastDay, onContinue }) {
  const config = PROFESSIONAL ? {installed:"Practice recorded.",watchFor:isLastDay?"Review your self-reported evidence.":PROFESSIONAL_DAYS[mod.id][dayIndex+1][1]} : DAY_CLOSE_CONFIG[mod.id]?.[dayIndex];
  const [fade, setFade] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFade(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg, opacity: fade ? 1 : 0, transition: "opacity 0.5s ease" }}>
      <Wrap>
        <div style={{ padding: "80px 0 100px", display: "flex", flexDirection: "column", alignItems: "flex-start", minHeight: "100vh", justifyContent: "center" }}>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: mod.color, marginBottom: "16px" }}>
            Day {dayIndex + 1} · {mod.title}
          </div>

          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(36px, 5vw, 52px)", color: C.text, lineHeight: 1.1, fontWeight: 400, marginBottom: "32px" }}>
            Logged.
          </div>

          {config && (
            <>
              <div style={{ background: mod.colorDim, border: `2px solid ${mod.colorBorder}`, borderLeft: `4px solid ${mod.color}`, padding: "20px 24px", marginBottom: "20px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "10px" }}>
                  What just got installed
                </div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.text, lineHeight: 1.65, fontWeight: 500 }}>
                  {config.installed}
                </div>
              </div>

              <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.gold}`, padding: "20px 24px", marginBottom: "40px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "10px" }}>
                  {isLastDay ? "Gate" : "Watch for tomorrow"}
                </div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: "#C8D0E0", lineHeight: 1.7 }}>
                  {config.watchFor}
                </div>
              </div>
            </>
          )}

          <BtnPrimary onClick={onContinue} full>
            {isLastDay ? "Open Gate →" : `Continue to Day ${dayIndex + 2} →`}
          </BtnPrimary>
        </div>
      </Wrap>
    </div>
  );
}

function Tag({ children, color, bgColor, borderColor }) {
  return (
    <span style={{ 
      fontFamily: "'DM Mono', monospace", 
      fontSize: "12px", 
      letterSpacing: "0.2em", 
      textTransform: "uppercase", 
      color, 
      padding: "6px 14px", 
      border: `2px solid ${borderColor}`, 
      background: bgColor, 
      display: "inline-block",
      fontWeight: 500
    }}>
      {children}
    </span>
  );
}

function SystemTag({ children }) {
  return (
    <div style={{ 
      fontFamily: "'DM Mono', monospace", 
      fontSize: "12px", 
      letterSpacing: "0.25em", 
      color: C.muted, 
      textTransform: "uppercase", 
      marginBottom: "28px", 
      display: "flex", 
      alignItems: "center", 
      gap: "12px" 
    }}>
      <span style={{ width: "32px", height: "2px", background: C.muted, display: "inline-block" }} />
      {children}
    </div>
  );
}

function Wrap({ children, maxWidth = "680px" }) {
  return (
    <div style={{ 
      position: "relative", 
      zIndex: 1, 
      width: "100%",
      maxWidth: maxWidth, 
      margin: "0 auto", 
      padding: "0 20px",
      boxSizing: "border-box"
    }}>
      {children}
    </div>
  );
}

function Page({ children, maxWidth = "680px" }) {
  return (
    <div style={{ 
      minHeight: "100vh", 
      width: "100%", 
      maxWidth: "100%",
      background: C.bg, 
      color: C.text,
      margin: 0,
      padding: 0,
      boxSizing: "border-box"
    }}>
      <Wrap maxWidth={maxWidth}>{children}</Wrap>
    </div>
  );
}

// Entry Screen
function EntryScreen({ onEnter }) {
  const [fade, setFade] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFade(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg, opacity: fade ? 1 : 0, transition: "opacity 0.8s ease" }}>
      <Wrap>
        <div style={{ padding: "80px 0 48px", borderBottom: `2px solid ${C.border}`, marginBottom: "48px" }}>
          <SystemTag>HS-POS · Phase 2 · {PROFESSIONAL ? "Professional" : "Social"} · Execution Modules</SystemTag>
          <h1 style={{ 
            fontFamily: "'DM Serif Display', serif", 
            fontSize: "clamp(52px, 10vw, 84px)", 
            lineHeight: 0.98, 
            color: C.text, 
            marginBottom: "24px", 
            fontWeight: 400,
            letterSpacing: "-0.02em"
          }}>
            Begin the<br/><em style={{ fontStyle: "italic", color: C.gold }}>Correction.</em>
          </h1>
          <div style={{ 
            fontSize: "18px", 
            color: C.text, 
            lineHeight: 1.65, 
            marginBottom: "32px", 
            fontWeight: 500, 
            borderLeft: `4px solid ${C.gold}`, 
            paddingLeft: "18px" 
          }}>
            {PROFESSIONAL ? "Practice the area suggested by your self-report." : "You now know the problem. What you don’t have yet is the correction."}
          </div>
          <div style={{ marginBottom: "40px" }}>
            <p style={{ fontSize: "17px", color: C.muted, lineHeight: 1.8, marginBottom: "16px" }}>
              {PROFESSIONAL ? "Your workplace practice notes are stored in this browser, separately from your Social track. Avoid entering confidential or identifying workplace information. SMS reminders are not available for this track." : "This is the second phase of HS-POS. The diagnostic identified your primary impediment. This is the structured correction."}
            </p>
            <p style={{ fontSize: "17px", color: C.muted, lineHeight: 1.8, marginBottom: "0" }}>
              Each module is a 7-day correction arc. You start with the highest-priority breakdown point and build forward from there.
            </p>
          </div>
          <BtnPrimary onClick={onEnter}>Begin</BtnPrimary>
        </div>
        <div style={{ 
          fontFamily: "'DM Mono', monospace", 
          fontSize: "12px", 
          color: C.muted, 
          lineHeight: 1.8, 
          marginTop: "60px", 
          paddingTop: "32px", 
          borderTop: `2px solid ${C.border}`,
          paddingBottom: "80px"
        }}>
          7-day execution modules. Built to match the diagnostic logic and continue the correction without breaking continuity.<br/>
          Human Social Performance Operating System · 100 Acrez Holdings, LLC
        </div>
      </Wrap>
    </div>
  );
}

// Phone Setup Screen
function PhoneSetupScreen({ onComplete }) {
  const [phone, setPhone] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingPhone, setPendingPhone] = useState("");
  const [code, setCode] = useState("");

  const formatPhone = (val) => {
    const digits = val.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0,3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;
  };

  const getE164 = (val) => {
    const digits = val.replace(/\D/g, "");
    return digits.length === 10 ? `+1${digits}` : null;
  };

  const handleSubmit = async () => {
    const e164 = getE164(phone);
    if (!e164) {
      setError("Enter a valid 10-digit US phone number.");
      return;
    }
    setSending(true);
    setError("");

    try {
      await ensureApiSession();
      const res = await fetch("/api/register-phone", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: e164,
          moduleId: getAssignedPrimaryModule(),
          frequency,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || "Registration failed. Reminders were not saved.");
        return;
      }
      if (data.verificationRequired) {
        setPendingPhone(e164);
        setError(data.reclaim ? "This number is already registered. Enter the verification code to restore your reminder settings." : "");
        return;
      }
      saveUserPhone(e164, frequency);
      onComplete();
    } catch (err) {
      setError(err.message || "Registration failed. Reminders were not saved.");
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await ensureApiSession();
      const res = await fetch("/api/verify-phone", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: pendingPhone, code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || "Verification failed. Reminders were not saved.");
        return;
      }
      saveUserPhone(pendingPhone, data.frequency || frequency);
      onComplete();
    } catch (err) {
      setError(err.message || "Verification failed. Reminders were not saved.");
    } finally {
      setSending(false);
    }
  };

  const frequencies = [
    { id: "daily", label: "Every day", note: "Recommended" },
    { id: "alternate", label: "Every other day", note: "" },
    { id: "off", label: "Off", note: "" },
  ];

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "80px 0 100px" }}>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.gold, marginBottom: "24px" }}>
            Daily Protocol Reminder
          </div>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(32px, 5vw, 48px)", color: C.text, lineHeight: 1.1, fontWeight: 400, marginBottom: "20px" }}>
            Stay in the arc.
          </div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: C.muted, lineHeight: 1.8, marginBottom: "12px" }}>
            Each morning you'll receive a text with your protocol reminder for the day. It takes 3 seconds to read. It keeps the thread alive when life gets busy.
          </div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "14px", color: C.dim, lineHeight: 1.7, marginBottom: "40px" }}>
            Your number is used only for HS-POS reminders. Never shared. Reply STOP at any time to opt out.
          </div>

          {/* Phone input */}
          <div style={{ marginBottom: "32px" }}>
            <label htmlFor="hspos-phone" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "10px" }}>
              Your mobile number
            </label>
            <input
              id="hspos-phone"
              value={phone}
              onChange={e => { setPhone(formatPhone(e.target.value)); setError(""); }}
              placeholder="(555) 000-0000"
              inputMode="numeric"
              autoComplete="tel"
              style={{ width: "100%", background: C.surface, border: `2px solid ${error ? "#E8833A" : C.border}`, color: C.text, padding: "16px 20px", fontFamily: "'Syne', sans-serif", fontSize: "18px", outline: "none", letterSpacing: "0.05em" }}
            />
            {error && (
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: "#E8833A", marginTop: "8px" }}>
                {error}
              </div>
            )}
          </div>

          {/* Frequency selection */}
          <div style={{ marginBottom: "40px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "14px" }}>
              Reminder frequency
            </div>
            {frequencies.map(f => (
              <button type="button" key={f.id} aria-pressed={frequency === f.id} onClick={() => setFrequency(f.id)} style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", marginBottom: "8px", background: frequency === f.id ? C.surface : "transparent", border: `1px solid ${frequency === f.id ? C.muted : C.border}`, cursor: "pointer", transition: "all 0.15s", color: "inherit" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ width: "16px", height: "16px", borderRadius: "50%", border: `2px solid ${frequency === f.id ? C.text : C.dim}`, background: frequency === f.id ? C.text : "transparent", transition: "all 0.15s" }} />
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: frequency === f.id ? C.text : C.muted, fontWeight: frequency === f.id ? 600 : 400 }}>
                    {f.label}
                  </div>
                </div>
                {f.note && (
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", color: C.gold, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                    {f.note}
                  </div>
                )}
              </button>
            ))}
          </div>

          {pendingPhone ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <label htmlFor="hspos-otp" style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted }}>
                Verification code
              </label>
              <input
                id="hspos-otp"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                style={{ width: "100%", background: C.surface, border: `2px solid ${C.border}`, color: C.text, padding: "16px 20px", fontFamily: "'Syne', sans-serif", fontSize: "18px" }}
              />
              <BtnPrimary onClick={handleVerify} disabled={sending} full>
                {sending ? "Verifying..." : "Verify number"}
              </BtnPrimary>
            </div>
          ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <BtnPrimary onClick={handleSubmit} disabled={sending} full>
              {sending ? "Sending verification..." : "Set Up Reminders"}
            </BtnPrimary>
            <button type="button" onClick={onComplete} style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.muted, textAlign: "center", cursor: "pointer", textDecoration: "underline", textDecorationStyle: "dotted", padding: "8px", background: "none", border: "none" }}>
              Skip — I'll manage my own schedule
            </button>
          </div>
          )}
        </div>
      </Wrap>
    </div>
  );
}

function ReminderPreferences() {
  const phone = loadUserPhone();
  const [frequency, setFrequency] = useState(loadSmsFrequency());
  const [status, setStatus] = useState("");
  const [pendingFrequency, setPendingFrequency] = useState("");
  const [code, setCode] = useState("");
  if (!phone) {
    return (
      <div style={{ marginBottom: "32px", color: C.muted, fontFamily: "'Syne', sans-serif", fontSize: "14px", lineHeight: 1.6 }}>
        SMS reminders are off for this browser. Reply STOP to any HS-POS text to opt out.
      </div>
    );
  }
  const options = [
    { id: "daily", label: "Every day" },
    { id: "alternate", label: "Every other day" },
    { id: "off", label: "Off" },
  ];
  return (
    <div style={{ marginBottom: "32px", paddingBottom: "24px", borderBottom: `1px solid ${C.border}` }}>
      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "12px" }}>
        Reminder frequency
      </div>
      {options.map((option) => (
        <button
          type="button"
          aria-pressed={frequency === option.id}
          key={option.id}
          onClick={async () => {
            const result = await updateSmsFrequency(option.id);
            if (result === "verify") {
              setPendingFrequency(option.id);
              setStatus("Verify this number again before reminders can resume.");
              return;
            }
            if (result === true) {
              setFrequency(option.id);
              setPendingFrequency("");
              setStatus("Reminder preference saved.");
              return;
            }
            setStatus("Reminder preference could not be saved.");
          }}
          style={{ marginRight: "8px", marginBottom: "8px", background: frequency === option.id ? C.text : "transparent", color: frequency === option.id ? C.bg : C.muted, border: `2px solid ${frequency === option.id ? C.text : C.border}`, padding: "8px 14px", fontFamily: "'Syne', sans-serif", fontSize: "13px", cursor: "pointer" }}
        >
          {option.label}
        </button>
      ))}
      {pendingFrequency ? (
        <div style={{ marginTop: "12px" }}>
          <label htmlFor="hspos-pref-otp" style={{ display: "block", color: C.muted, marginBottom: "8px" }}>Verification code</label>
          <input id="hspos-pref-otp" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" style={{ width: "100%", maxWidth: "240px", background: C.surface, border: `2px solid ${C.border}`, color: C.text, padding: "10px 12px" }} />
          <button type="button" onClick={async () => {
            try {
              await ensureApiSession();
              const res = await fetch("/api/verify-phone", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phoneNumber: phone, code: code.trim() }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok || !data.success) {
                setStatus(data.error || "Verification failed. Reminders were not changed.");
                return;
              }
              const restored = data.frequency || pendingFrequency;
              saveUserPhone(phone, restored);
              setFrequency(restored);
              setPendingFrequency("");
              setStatus(data.reclaim ? "Reminder settings restored." : "Reminder preference saved.");
            } catch (err) {
              setStatus(err.message || "Verification failed. Reminders were not changed.");
            }
          }} style={{ marginLeft: "8px", padding: "10px 14px", background: C.text, color: C.bg, border: "none", cursor: "pointer" }}>Verify</button>
        </div>
      ) : null}
      {status && <p role="status" style={{ color: C.muted, marginTop: "8px" }}>{status}</p>}
    </div>
  );
}

// Module Select Screen
function ModuleSelect({ primaryModule, assignedModules, onSelect, completedModules, onViewCard, onFullReset }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [handoffStatus, setHandoffStatus] = useState("");
  const allComplete = assignedModules.every(id => completedModules.includes(id));

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap maxWidth="min(900px, 100%)">
        <div style={{ padding: "80px 0 120px" }}>
          <SystemTag>Execution Modules</SystemTag>
          <h1 style={{ 
            fontFamily: "'DM Serif Display', serif", 
            fontSize: "clamp(44px, 7vw, 68px)", 
            color: C.text, 
            marginBottom: "20px", 
            lineHeight: 1.05, 
            fontWeight: 400 
          }}>
            Your Correction Arc
          </h1>
          <div style={{ 
            fontFamily: "'Syne', sans-serif", 
            fontSize: "17px", 
            color: C.muted, 
            lineHeight: 1.8, 
            marginBottom: "48px", 
            paddingBottom: "32px", 
            borderBottom: `2px solid ${C.border}` 
          }}>
            Your diagnostic assigned the correction arc below. Modules that were not assigned are shown for context and are not required for completion.
          </div>
          {!PROFESSIONAL && !PORTFOLIO_RELEASE && <ReminderPreferences />}
          {MODULES.map((mod, i) => {
            const done = completedModules.includes(mod.id);
            const assigned = assignedModules.includes(mod.id);
            const unlocked = assigned;
            const active = assigned && !done;
            const primary = mod.id === primaryModule;
            return (
              <button
                type="button"
                key={mod.id}
                disabled={!unlocked}
                onClick={() => { if (unlocked) onSelect(mod.id); }}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  background: active ? C.surface : "transparent",
                  border: `2px solid ${active ? mod.colorBorder : done ? C.doneBorder : unlocked ? C.border : C.dim}`,
                  padding: "28px 32px",
                  marginBottom: "16px",
                  cursor: unlocked ? "pointer" : "default",
                  transition: "all 0.2s ease",
                  position: "relative",
                  overflow: "hidden",
                  color: "inherit"
                }}
              >
                {primary && (
                  <div style={{ 
                    position: "absolute", 
                    top: 0, 
                    right: 0, 
                    background: C.gold, 
                    color: C.bg, 
                    fontFamily: "'DM Mono', monospace", 
                    fontSize: "11px", 
                    letterSpacing: "0.2em", 
                    textTransform: "uppercase", 
                    padding: "6px 14px", 
                    fontWeight: 700 
                  }}>
                    Assigned Route
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: "20px", marginBottom: active ? "12px" : 0 }}>
                  <div style={{ 
                    width: "52px", 
                    height: "52px", 
                    borderRadius: "50%", 
                    display: "flex", 
                    alignItems: "center", 
                    justifyContent: "center", 
                    background: done ? C.doneDim : mod.colorDim, 
                    border: `2px solid ${done ? C.doneBorder : mod.colorBorder}`, 
                    fontFamily: "'DM Mono', monospace", 
                    fontSize: "18px", 
                    fontWeight: 700, 
                    color: done ? C.done : mod.color 
                  }}>
                    {done ? "✓" : mod.number}
                  </div>
                  <div>
                    <div style={{ 
                      fontFamily: "'Syne', sans-serif", 
                      fontSize: "22px", 
                      fontWeight: 700, 
                      color: unlocked ? C.text : C.dim 
                    }}>
                      {mod.title}
                    </div>
                    <div style={{ 
                      fontFamily: "'DM Mono', monospace", 
                      fontSize: "11px", 
                      color: unlocked ? C.muted : C.dim, 
                      letterSpacing: "0.15em", 
                      marginTop: "4px" 
                    }}>
                      {done ? "INSTALLED" : assigned ? "ASSIGNED · 7 DAYS · 3 PHASES" : "NOT ASSIGNED"}
                    </div>
                  </div>
                </div>
                {active && (
                  <div style={{ 
                    fontFamily: "'Syne', sans-serif", 
                    fontSize: "16px", 
                    color: C.muted, 
                    lineHeight: 1.65, 
                    paddingLeft: "72px" 
                  }}>
                    {mod.subtitle}
                  </div>
                )}
              </button>
            );
          })}

          {/* Reference Card — permanent, appears when all modules complete */}
          {allComplete && (
            <div style={{ marginTop: "40px", paddingTop: "40px", borderTop: `2px solid ${C.border}` }}>
              <div style={{
                background: C.surface,
                border: `2px solid ${C.gold}`,
                padding: "28px 32px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "20px",
              }}>
                <div>
                  <div style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: "11px",
                    letterSpacing: "0.2em",
                    textTransform: "uppercase",
                    color: C.gold,
                    marginBottom: "8px",
                  }}>
                    Operating Reference
                  </div>
                  <div style={{
                    fontFamily: "'Syne', sans-serif",
                    fontSize: "18px",
                    fontWeight: 700,
                    color: C.text,
                    marginBottom: "6px",
                  }}>
                    Your Reference Card
                  </div>
                  <div style={{
                    fontFamily: "'Syne', sans-serif",
                    fontSize: "14px",
                    color: C.muted,
                    lineHeight: 1.6,
                  }}>
                    {PROFESSIONAL ? "Pressure signature, identity anchor, delay narrative, evidence read — pulled from your logs." : "Spike signature, identity anchor, override script, signal read — pulled from your logs."}
                  </div>
                </div>
                <button
                  onClick={onViewCard}
                  style={{
                    background: "transparent",
                    border: `2px solid ${C.gold}`,
                    color: C.gold,
                    padding: "12px 24px",
                    fontFamily: "'Syne', sans-serif",
                    fontSize: "13px",
                    fontWeight: 700,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                  }}
                >
                  View Card →
                </button>
              </div>
              <button
                onClick={() => openPhase3(primaryModule, setHandoffStatus)}
                style={{
                  marginTop: "16px",
                  width: "100%",
                  padding: "16px 24px",
                  background: C.gold,
                  color: C.bg,
                  border: "none",
                  fontFamily: "'Syne', sans-serif",
                  fontSize: "14px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                }}
              >
                Begin Phase 3 — Calibration Lab →
              </button>
              {handoffStatus && <p role="status" style={{ color: C.muted, lineHeight: 1.5, textAlign: "center", marginTop: "12px" }}>{handoffStatus}</p>}
            </div>
          )}

        </div>

        {/* Full System Reset */}
        <div style={{ marginTop: "60px", paddingTop: "32px", borderTop: "2px solid #252A36", textAlign: "center" }}>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: "#9BA3B5", cursor: "pointer", letterSpacing: "0.15em", textTransform: "uppercase", textDecoration: "underline", textDecorationStyle: "dotted", background: "none", border: "none" }}
            >
              Reset all progress
            </button>
          ) : (
            <div style={{ background: "#13161D", border: "2px solid #252A36", borderLeft: "4px solid #E05252", padding: "20px 24px", textAlign: "left" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: "#E05252", marginBottom: "10px" }}>
                Full Reset
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#9BA3B5", lineHeight: 1.7, marginBottom: "20px" }}>
                This will delete all logs, completed days, and module progress. Your phone registration stays active. This cannot be undone.
              </div>
              <div style={{ display: "flex", gap: "12px" }}>
                <button
                  onClick={() => { onFullReset(); setConfirmReset(false); }}
                  style={{ background: "#E05252", color: "#fff", border: "none", padding: "12px 24px", fontFamily: "'Syne', sans-serif", fontSize: "13px", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", cursor: "pointer" }}
                >
                  Yes, Reset Everything
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  style={{ background: "transparent", color: "#9BA3B5", border: "2px solid #252A36", padding: "12px 24px", fontFamily: "'Syne', sans-serif", fontSize: "13px", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", cursor: "pointer" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

      </Wrap>
    </div>
  );
}

// Day View Screen
function DayView({ mod, dayIndex, existingLog, completedDays, onLog, onBack, onAdvance, quickLogCount, decisionEvidence }) {
  const dayData = mod.days[dayIndex];
  const [log, setLog] = useState(existingLog || "");
  const requiresCounts = mod.id === "decision" && dayIndex === 6;
  const [seen, setSeen] = useState(requiresCounts && decisionEvidence ? String(decisionEvidence.seen) : "");
  const [acted, setActed] = useState(requiresCounts && decisionEvidence ? String(decisionEvidence.acted) : "");
  const counts = parseDecisionCounts(seen, acted);
  const [saved, setSaved] = useState(!!existingLog && (!requiresCounts || validDecisionCounts(decisionEvidence)));
  const [showDayClose, setShowDayClose] = useState(false);
  const [closedViaQuickLog, setClosedViaQuickLog] = useState(false);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [quickReason, setQuickReason] = useState(null);
  const [quickNote, setQuickNote] = useState("");
  const isLastDay = dayIndex === 6;
  const currentPhase = mod.phases.find(p => p.days.includes(dayData.day));
  const canSubmit = isMeaningfulEvidence(log, 12) && (!requiresCounts || counts !== null);
  const presenceMessage = PRESENCE_MESSAGES[mod.id]?.[dayIndex] || "";
  const milestone = TRANSFORMATION_MILESTONES[mod.id]?.[dayIndex] || "";

  // Quick log rules: max 2 per module, not allowed on days 6 or 7
  const canUseQuickLog = quickLogCount < 2 && dayIndex < 5;
  const quickLogLimitReached = quickLogCount >= 2;

  const handleSubmit = useCallback(() => {
    saveLastActivity(mod.id);
    if (!canSubmit) return;
    onLog(dayIndex, trimLogText(log), requiresCounts ? counts : undefined);
    setClosedViaQuickLog(false);
    setSaved(true);
    setShowDayClose(true);
  }, [dayIndex, log, onLog, mod.id, canSubmit, requiresCounts, counts]);

  const handleDayCloseConfirm = useCallback(() => {
    onAdvance(dayIndex, closedViaQuickLog);
  }, [dayIndex, onAdvance, closedViaQuickLog]);

  const handleQuickSubmit = useCallback(() => {
    if (!quickReason || !isMeaningfulEvidence(quickNote, 12)) return;
    const quickEntry = `[QUICK LOG — ${QUICK_LOG_REASONS.find(r => r.id === quickReason)?.label}]\n${quickNote.trim()}`;
    saveLastActivity(mod.id);
    onLog(dayIndex, quickEntry);
    setClosedViaQuickLog(true);
    setSaved(true);
    setShowDayClose(true);
  }, [quickReason, quickNote, dayIndex, onLog, mod.id]);

  if (showDayClose) {
    return (
      <DayCloseScreen
        mod={mod}
        dayIndex={dayIndex}
        isLastDay={isLastDay}
        onContinue={handleDayCloseConfirm}
      />
    );
  }

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "60px 0 100px" }}>
          <button type="button" onClick={onBack} style={{ fontFamily: "'DM Mono', monospace", fontSize: "13px", color: C.muted, cursor: "pointer", marginBottom: "32px", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: 0 }}>
            ← {mod.title}
          </button>

          {/* Progress bar */}
          <div style={{ display: "flex", gap: "4px", marginBottom: "28px" }}>
            {mod.days.map((_, i) => (
              <div key={i} style={{ flex: 1, height: "3px", background: i <= dayIndex || completedDays.includes(i) ? mod.color : C.border, opacity: i === dayIndex ? 1 : (i < dayIndex || completedDays.includes(i)) ? 0.5 : 0.2 }} />
            ))}
          </div>

          {/* System Presence Message */}
          {presenceMessage && (
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderLeft: `3px solid ${mod.color}`, padding: "14px 18px", marginBottom: "28px", fontFamily: "'DM Mono', monospace", fontSize: "12px", color: "#A8B4C8", lineHeight: 1.7, letterSpacing: "0.03em" }}>
              {presenceMessage}
            </div>
          )}

          <Tag color={mod.color} bgColor={mod.colorDim} borderColor={mod.colorBorder}>
            Phase {dayData.phase} — {currentPhase?.name}
          </Tag>

          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(44px, 7vw, 64px)", color: C.text, marginTop: "16px", marginBottom: "6px", lineHeight: 1.05, fontWeight: 400 }}>
            Day {dayData.day}
          </div>

          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "24px", fontWeight: 600, color: C.text, marginBottom: "6px" }}>
            {dayData.title}
          </div>

          {/* Transformation milestone */}
          {milestone && (
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: C.dim, marginBottom: "28px" }}>
              Milestone → {milestone}
            </div>
          )}

          <div style={{ background: mod.colorDim, borderLeft: `4px solid ${mod.color}`, padding: "18px 22px", marginBottom: "32px", fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.text, lineHeight: 1.65, fontWeight: 500 }}>
            {dayData.objective}
          </div>

          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: "#D0D8E8", lineHeight: 1.85, marginBottom: "36px", whiteSpace: "pre-line" }}>
            {dayData.content}
          </div>

          {!dayData.mirpIntro && /\b(A52|MIRP)\b/.test(dayData.content) && (
            <details style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "16px", marginBottom: "24px", color: C.muted, lineHeight: 1.65 }}>
              <summary style={{ cursor: "pointer", color: C.text }}>Protocol reference: A52 and MIRP</summary>
              <p><strong>A52:</strong> One 12-second breathing cycle, 5 seconds in, 5 seconds out, 2-second pause. Breathe normally if uncomfortable.</p>
              <p><strong>MIRP:</strong> Mid-Interaction Reset Protocol — Notice the shift, Downshift, Anchor to observable facts, Move with one appropriate action.</p>
            </details>
          )}
          {/* MIRP Definition Block — shown only on first introduction */}
          {dayData.mirpIntro && (
            <div style={{ background: C.surface, border: `2px solid ${mod.colorBorder}`, borderLeft: `4px solid ${mod.color}`, padding: "22px 26px", marginBottom: "36px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.25em", textTransform: "uppercase", color: mod.color, marginBottom: "14px" }}>
                What is MIRP?
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: C.text, fontWeight: 600, marginBottom: "12px" }}>
                Mid-Interaction Reset Protocol
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.75, marginBottom: "18px" }}>
                A four-step protocol you run in under 12 seconds when your nervous system spikes during an interaction. It doesn't end the interaction — it resets your operating state inside it.
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  { step: "NOTICE", def: "Name the spike internally. \"There it is.\" Don't act on it yet." },
                  { step: "DOWNSHIFT", def: "One A52 cycle: 5-second inhale, 5-second exhale, 2-second hold. Shoulders down." },
                  { step: "ANCHOR", def: "What is literally happening right now? Not what went wrong — what is present." },
                  { step: "MOVE", def: "One simple question or observation. No performance. No explanation." },
                ].map(({ step, def }) => (
                  <div key={step} style={{ display: "flex", gap: "14px", alignItems: "flex-start" }}>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", color: mod.color, minWidth: "90px", paddingTop: "2px", fontWeight: 500 }}>
                      {step}
                    </div>
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "14px", color: "#A8B4C8", lineHeight: 1.65 }}>
                      {def}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${C.border}` }}>
                You won't run this until Day 5. Today you're building the sensor it depends on.
              </div>
            </div>
          )}

          {/* Daily Checkpoint (renamed from Success Metric) */}
          <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.gold}`, padding: "18px 22px", marginBottom: "36px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "6px" }}>
              Daily Checkpoint
            </div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", color: C.dim, marginBottom: "12px", letterSpacing: "0.05em" }}>
              Yes or No — both are data
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: "#C8D0E0", lineHeight: 1.65, fontStyle: "italic" }}>
              {dayData.metric}
            </div>
          </div>

          {/* Standard Rep Log */}
          {!showQuickLog && (
            <div style={{ marginBottom: "24px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "14px", background: C.surface, padding: "12px 20px", border: `2px solid ${C.border}` }}>
                Rep Log
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: mod.color, marginBottom: "14px", fontStyle: "italic", padding: "0 6px" }}>
                {dayData.logPrompt}
              </div>
              <label htmlFor="hspos-rep-log" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "8px" }}>Rep log</label>
              <textarea
                id="hspos-rep-log"
                value={log}
                onChange={(e) => { setLog(e.target.value); setSaved(false); }}
                placeholder="Record the rep exactly as it happened."
                style={{ width: "100%", minHeight: "200px", background: C.surface, border: `2px solid ${C.border}`, color: C.text, padding: "18px 22px", fontFamily: "'Syne', sans-serif", fontSize: "16px", lineHeight: 1.7, resize: "vertical", outline: "none" }}
              />
            </div>
          )}

          {requiresCounts && !showQuickLog && (
            <fieldset style={{ border: `2px solid ${C.border}`, padding: "18px", color: C.text, marginBottom: "24px" }}>
              <legend>Day 7 accountability counts</legend>
              <p style={{ color: C.muted, lineHeight: 1.5 }}>Report only valid opportunities you actually encountered. An honest missed opportunity is useful data, not a failure of character.</p>
              <label style={{ display: "block", margin: "12px 0" }}>Valid openings seen
                <input type="number" min="0" step="1" inputMode="numeric" value={seen} onChange={e => {setSeen(e.target.value);setSaved(false);}} style={{ display: "block", width: "100%", padding: "10px", background: C.bg, color: C.text, border: `1px solid ${C.border}` }}/>
              </label>
              <label style={{ display: "block", margin: "12px 0" }}>Valid openings acted on
                <input type="number" min="0" step="1" inputMode="numeric" value={acted} onChange={e => {setActed(e.target.value);setSaved(false);}} style={{ display: "block", width: "100%", padding: "10px", background: C.bg, color: C.text, border: `1px solid ${C.border}` }}/>
              </label>
              <p role="status" style={{ color: counts && decisionGatePassed(counts) ? C.done : C.muted }}>{counts ? `${counts.acted}/${counts.seen} acted on; ${counts.seen - counts.acted} missed or deferred. These counts are self-reported.` : "Enter whole nonnegative counts. Acted on cannot exceed seen."}</p>
            </fieldset>
          )}
          {/* Quick Log Panel */}
          {showQuickLog && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.dim}`, padding: "22px 24px", marginBottom: "24px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "16px" }}>
                Quick Log — Select a reason
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "20px" }}>
                {QUICK_LOG_REASONS.map(r => (
                  <button type="button" aria-pressed={quickReason === r.id} key={r.id} onClick={() => setQuickReason(r.id)} style={{ padding: "8px 16px", background: quickReason === r.id ? C.surface2 : "transparent", border: `1px solid ${quickReason === r.id ? C.muted : C.border}`, color: quickReason === r.id ? C.text : C.muted, fontFamily: "'Syne', sans-serif", fontSize: "13px", cursor: "pointer", transition: "all 0.15s" }}>
                    {r.label}
                  </button>
                ))}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "13px", color: C.muted, marginBottom: "10px" }}>
                One sentence — what did you notice today?
              </div>
              <label htmlFor="hspos-quick-note" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "8px" }}>Quick log note</label>
              <textarea
                id="hspos-quick-note"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="One observation from today..."
                style={{ width: "100%", minHeight: "80px", background: C.bg, border: `2px solid ${C.border}`, color: C.text, padding: "12px 14px", fontFamily: "'Syne', sans-serif", fontSize: "14px", lineHeight: 1.6, resize: "none", outline: "none" }}
              />
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginTop: "12px" }}>
                Quick log counts toward your {2 - quickLogCount} remaining for this module. Gate requires full evidence.
              </div>
            </div>
          )}

          {/* Quick log toggle and limit warning */}
          {!saved && (
            <div style={{ marginBottom: "24px" }}>
              {!showQuickLog && canUseQuickLog && (
                <button type="button" onClick={() => setShowQuickLog(true)} style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.muted, cursor: "pointer", textDecoration: "underline", textDecorationStyle: "dotted", background: "none", border: "none", padding: 0 }}>
                  Can't do a full rep today? Use Quick Log ({2 - quickLogCount} remaining this module)
                </button>
              )}
              {!showQuickLog && quickLogLimitReached && dayIndex < 5 && (
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.gold }}>
                  Quick log limit reached. Full rep required before gate.
                </div>
              )}
              {showQuickLog && (
                <button type="button" onClick={() => setShowQuickLog(false)} style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.muted, cursor: "pointer", textDecoration: "underline", textDecorationStyle: "dotted", background: "none", border: "none", padding: 0 }}>
                  ← Back to full rep log
                </button>
              )}
            </div>
          )}

          {/* Submit buttons */}
          {!showQuickLog && canSubmit && (
            <BtnPrimary onClick={handleSubmit} disabled={saved} full>
              {saved ? "Logged ✓" : "Log Rep & Continue"}
            </BtnPrimary>
          )}
          {!showQuickLog && !canSubmit && (
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", color: C.dim, textAlign: "center", padding: "16px 0" }}>
              {requiresCounts ? "Add your rep log and valid accountability counts above." : "Add your rep log above to continue."}
            </div>
          )}
          {showQuickLog && quickReason && isMeaningfulEvidence(quickNote, 12) && (
            <BtnPrimary onClick={handleQuickSubmit} full>
              Submit Quick Log
            </BtnPrimary>
          )}
        </div>
      </Wrap>
    </div>
  );
}

// Gate Screen
function GateScreen({ mod, logs, onPass, onRetry, decisionEvidence }) {
  const day6Log = logs?.[5] || "";
  const day7Log = logs?.[6] || "";

  const [evidenceSignature, setEvidenceSignature] = useState("");
  const [evidenceAction, setEvidenceAction] = useState("");
  const [checks, setChecks] = useState({
    repsComplete: false,
    protocolExecuted: false,
    outcomeHonored: false,
    loggedHonestly: false,
  });

  const gateConfig = PROFESSIONAL ? {
      signatureLabel: "What you observed",
      signatureHint: mod.gate + " Describe the relevant workplace practice in your own words.",
      actionLabel: "How you responded",
      actionHint: "Describe your action or appropriate decision to defer, and what was explicitly confirmed.",
      checklist: {
        repsComplete:"I completed the Day 6 and Day 7 practice logs.",
        protocolExecuted:"I practiced the assigned skill within my role and permissions.",
        outcomeHonored:"I respected others' boundaries and any required review or approval.",
        loggedHonestly:"These are my own accurate self-reports, not independent verification."
      }
    } : {
    state: {
      signatureLabel: "Your spike signature",
      signatureHint: "Write the exact physical pattern your body runs under pressure — jaw, breath, vision, posture. Use the language you used in your Day 4 log.",
      actionLabel: "How you ran MIRP",
      actionHint: "Walk through the four steps — NOTICE, DOWNSHIFT, ANCHOR, MOVE — and what actually happened at each one.",
      checklist: {
        repsComplete: "I completed the required Day 6 and Day 7 reps.",
        protocolExecuted: "I ran MIRP during a live spike, not after the fact.",
        outcomeHonored: "I stayed in and either recovered or exited cleanly.",
        loggedHonestly: "My logs reflect what happened, not what I wish happened.",
      },
    },
    identity: {
      signatureLabel: "Your identity anchor statement",
      signatureHint: "Write the exact statement you built on Day 1. Then describe the moment the Shift occurred — who was in front of you and what changed.",
      actionLabel: "How you corrected the Shift",
      actionHint: "What did you do when you caught the anchor slipping? Pause, breath, return to baseline — describe what actually happened.",
      checklist: {
        repsComplete: "I completed the required Day 6 and Day 7 reps.",
        protocolExecuted: "I corrected a shift without performing harder.",
        outcomeHonored: "I maintained identity through the end of the interaction.",
        loggedHonestly: "My logs show the trigger and the correction honestly.",
      },
    },
    decision: {
      signatureLabel: "Your override script",
      signatureHint: "Write the exact language your brain used to delay action — verbatim, the way you wrote it on Day 2.",
      actionLabel: "How the 3-second trigger fired",
      actionHint: "Describe a specific moment: the opening appeared, the script tried to run, and what you did in those three seconds.",
      checklist: {
        repsComplete: "I completed the required Day 6 and Day 7 reps.",
        protocolExecuted: "I moved on valid openings using the preloaded trigger.",
        outcomeHonored: "My Day 7 counts reflect every valid opening, and I acted on each one.",
        loggedHonestly: "My logs capture real openings and whether I acted.",
      },
    },
    calibration: {
      signatureLabel: "The signal cluster you read",
      signatureHint: "Describe a specific interaction using the Green/Yellow/Red vocabulary — what behaviors told you which cluster it was.",
      actionLabel: "The decision you made based on it",
      actionHint: "What did you do when you read the cluster — advance, test once, or exit? Did you honor the read or push past it?",
      checklist: {
        repsComplete: "I completed the required Day 6 and Day 7 reps.",
        protocolExecuted: "I tested once or advanced only on earned evidence.",
        outcomeHonored: "I honored the read instead of forcing continuation.",
        loggedHonestly: "My logs show the signals, decision, and result honestly.",
      },
    },
  }[mod.id];

  const decisionPass = mod.id !== "decision" || decisionGatePassed(decisionEvidence);
  const completeLogs = gateLogsComplete(logs);
  const canPass =
    completeLogs && decisionPass &&
    isMeaningfulEvidence(evidenceSignature, 10) &&
    isMeaningfulEvidence(evidenceAction, 10) &&
    Object.values(checks).every(Boolean);

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "100px 0 120px", textAlign: "center" }}>
          <Tag color={mod.color} bgColor={mod.colorDim} borderColor={mod.colorBorder}>
            Progression Gate · Module {mod.number}
          </Tag>
          <div style={{ 
            fontFamily: "'DM Serif Display', serif", 
            fontSize: "clamp(32px, 5vw, 44px)", 
            color: C.text, 
            lineHeight: 1.3, 
            marginBottom: "20px", 
            marginTop: "28px", 
            fontWeight: 400 
          }}>
            {mod.gate}
          </div>
          
          {(day6Log || day7Log) && (
            <div style={{ 
              background: C.surface, 
              border: `2px solid ${C.border}`, 
              borderLeft: `4px solid ${mod.color}`, 
              padding: "18px 22px", 
              marginBottom: "32px", 
              textAlign: "left" 
            }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "14px" }}>
                Submitted Evidence
              </div>
              {day6Log && (
                <div style={{ marginBottom: day7Log ? "16px" : 0 }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginBottom: "6px" }}>
                    Day 6 — {mod.days[5].title}
                  </div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                    {day6Log}
                  </div>
                </div>
              )}
              {day7Log && (
                <div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginBottom: "6px" }}>
                    Day 7 — {mod.days[6].title}
                  </div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                    {day7Log}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ 
            background: C.surface, 
            border: `2px solid ${C.border}`, 
            borderLeft: `4px solid ${C.gold}`, 
            padding: "18px 22px", 
            marginBottom: "32px", 
            textAlign: "left" 
          }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "14px" }}>
              Gate Evidence
            </div>
            <div style={{ marginBottom: "18px" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: mod.color, fontStyle: "italic", marginBottom: "6px" }}>
                {gateConfig.signatureLabel}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "13px", color: C.muted, lineHeight: 1.6, marginBottom: "10px", paddingLeft: "12px", borderLeft: `2px solid ${C.border}` }}>
                {gateConfig.signatureHint}
              </div>
              <label htmlFor="hspos-evidence-signature" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "8px" }}>Named pattern</label>
              <textarea
                id="hspos-evidence-signature"
                value={evidenceSignature}
                onChange={(e) => setEvidenceSignature(e.target.value)}
                placeholder="Write the exact pattern in plain language..."
                style={{
                  width: "100%",
                  minHeight: "70px",
                  background: C.bg,
                  border: `2px solid ${C.border}`,
                  color: C.text,
                  padding: "12px 14px",
                  fontFamily: "'Syne', sans-serif",
                  fontSize: "14px",
                  lineHeight: 1.6,
                  resize: "vertical",
                  outline: "none",
                  marginBottom: "12px",
                }}
              />
            </div>
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: mod.color, fontStyle: "italic", marginBottom: "6px" }}>
                {gateConfig.actionLabel}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "13px", color: C.muted, lineHeight: 1.6, marginBottom: "10px", paddingLeft: "12px", borderLeft: `2px solid ${C.border}` }}>
                {gateConfig.actionHint}
              </div>
              <label htmlFor="hspos-evidence-action" style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "8px" }}>Action taken</label>
              <textarea
                id="hspos-evidence-action"
                value={evidenceAction}
                onChange={(e) => setEvidenceAction(e.target.value)}
                placeholder="What you did when it fired..."
                style={{
                  width: "100%",
                  minHeight: "70px",
                  background: C.bg,
                  border: `2px solid ${C.border}`,
                  color: C.text,
                  padding: "12px 14px",
                  fontFamily: "'Syne', sans-serif",
                  fontSize: "14px",
                  lineHeight: 1.6,
                  resize: "vertical",
                  outline: "none",
                }}
              />
            </div>
          </div>

          <div style={{ 
            background: C.surface, 
            border: `2px solid ${C.border}`, 
            borderLeft: `4px solid ${mod.color}`, 
            padding: "18px 22px", 
            marginBottom: "36px", 
            textAlign: "left" 
          }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "14px" }}>
              Required Confirmation
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {Object.entries(gateConfig.checklist).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    fontFamily: "'Syne', sans-serif",
                    fontSize: "14px",
                    color: "#C8D0E0",
                    lineHeight: 1.55,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checks[key]}
                    onChange={(e) => setChecks((prev) => ({ ...prev, [key]: e.target.checked }))}
                    style={{ marginTop: "3px", width: "18px", height: "18px", cursor: "pointer" }}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px", alignItems: "center" }}>
            {!completeLogs && <p role="status" style={{ color: C.gold }}>All seven logs and full Day 6 and Day 7 reps are required.</p>}
            {mod.id === "decision" && <p role="status" style={{ color: decisionPass ? C.done : C.gold, lineHeight: 1.6 }}>
              {validDecisionCounts(decisionEvidence) ? `Day 7: ${decisionEvidence.acted} of ${decisionEvidence.seen} valid openings acted on. Reported counts are internally consistent. Missed, deferred, or zero-opportunity days remain self-reported data, not proof of behavior.` : "Day 7 structured counts are missing or invalid. Return to Day 7 and log whole numbers where acted on does not exceed seen."}
            </p>}
            <BtnPrimary onClick={() => { if (canPass) onPass(); }} disabled={!canPass} full>
              Submit Gate Evidence
            </BtnPrimary>
            <BtnSecondary onClick={onRetry} full>
              Not There Yet — Run More Reps
            </BtnSecondary>
          </div>

          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", color: C.dim, marginTop: "28px", lineHeight: 1.6 }}>
            Progression checks self-reported records for completeness and consistency, not independently verified behavior.
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Synthesis Screen
function SynthesisScreen({ mod, logs, onContinue, journeyComplete }) {
  const config = SYNTHESIS_CONFIG[mod.id];
  const keyLog = logs?.[config.keyDayIndex] || "";
  const day1Log = logs?.[0] || "";
  const day7Log = logs?.[6] || "";
  const logCount = Object.values(logs || {}).filter(l => l && l.trim().length > 0).length;

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "60px 0 100px" }}>
          <div style={{ textAlign: "center", marginBottom: "48px" }}>
            <Tag color={mod.color} bgColor={mod.colorDim} borderColor={mod.colorBorder}>
              Module {mod.number} Complete · Your Arc
            </Tag>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(40px, 6vw, 60px)", color: C.text, lineHeight: 1.05, marginTop: "24px", fontWeight: 400 }}>
              {mod.title}
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: C.muted, lineHeight: 1.7, marginTop: "16px" }}>
              Seven days. One body of work. Read it back.
            </div>
          </div>

          {/* Key extraction */}
          <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${mod.color}`, padding: "32px 28px", marginBottom: "40px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "10px" }}>
              {config.keyDescriptor}
            </div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginBottom: "18px" }}>
              {config.keyLabel}
            </div>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(22px, 3.5vw, 28px)", color: C.text, lineHeight: 1.4, fontStyle: "italic", whiteSpace: "pre-wrap", fontWeight: 400 }}>
              {keyLog || "(no entry recorded)"}
            </div>
          </div>

          {/* Day 1 vs Day 7 */}
          {(day1Log || day7Log) && (
            <div style={{ marginBottom: "40px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "20px", paddingBottom: "10px", borderBottom: `2px solid ${C.border}` }}>
                Day 1 → Day 7
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "16px" }}>
                {day1Log && (
                  <div style={{ background: C.surface, border: `2px solid ${C.border}`, padding: "18px 22px" }}>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: C.dim, marginBottom: "12px" }}>Where you started</div>
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{day1Log}</div>
                  </div>
                )}
                {day7Log && (
                  <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${mod.color}`, padding: "18px 22px" }}>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: mod.color, marginBottom: "12px" }}>Where you ended</div>
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{day7Log}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Full Arc */}
          <div style={{ marginBottom: "40px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "20px", paddingBottom: "10px", borderBottom: `2px solid ${C.border}` }}>
              The Full Arc — All Seven Days
            </div>
            {mod.days.map((dayData, idx) => {
              const log = logs?.[idx];
              if (!log) return null;
              return (
                <div key={idx} style={{ marginBottom: "20px", paddingBottom: "20px", borderBottom: idx < 6 ? `1px solid ${C.border}` : "none" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: C.dim, marginBottom: "6px" }}>
                    Day {dayData.day} — {dayData.title}
                  </div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "13px", color: mod.color, fontStyle: "italic", marginBottom: "10px" }}>{dayData.logPrompt}</div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#B8C0D4", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{log}</div>
                </div>
              );
            })}
          </div>

          {/* ── SYSTEM VERDICT BLOCK ── */}
          <div style={{ background: C.surface, border: `2px solid ${mod.color}`, padding: "32px 28px", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: mod.color }}>
                System Verdict
              </div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: C.done, background: C.doneDim, border: `1px solid ${C.doneBorder}`, padding: "4px 12px" }}>
                Self-reported logs complete · {logCount}/7 Days Logged
              </div>
            </div>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(20px, 3vw, 26px)", color: C.text, lineHeight: 1.4, marginBottom: "20px", fontWeight: 400 }}>
              {config.installedCapability}
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#A8B4C8", lineHeight: 1.8, borderTop: `1px solid ${C.border}`, paddingTop: "18px" }}>
              {journeyComplete
                ? `You completed the ${mod.title} correction arc assigned by your diagnostic. The work you logged is now your operating reference.`
                : config.verdictStatement}
            </div>
          </div>

          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginBottom: "40px", paddingLeft: "4px" }}>
            {logCount === 7 ? "All seven days have self-reported logs." : `${logCount} of 7 days logged.`}
          </div>

          {/* Direction */}
          <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.gold}`, padding: "24px 28px", marginBottom: "40px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.gold, marginBottom: "14px" }}>Next</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.text, lineHeight: 1.7, fontWeight: 500 }}>
              {journeyComplete ? "Your assigned practice arc is complete. Continue reflecting and applying what you learned." : config.direction}
            </div>
          </div>

          <BtnPrimary onClick={onContinue} full>Mark Module {mod.number} Complete →</BtnPrimary>
        </div>
      </Wrap>
    </div>
  );
}

// Reference Card Screen
function ReferenceCardScreen({ onBack, assignedModules = null }) {
  const [copied, setCopied] = useState(false);
  const assigned = assignedModules || loadState()?.diagnostic?.assignedModules || VALID_MODULES;
  const cardData = Object.entries(REFERENCE_CARD_CONFIG)
    .filter(([moduleId]) => assigned.includes(moduleId))
    .map(([moduleId, config]) => ({
    moduleId, ...config,
    log: loadModuleLog(moduleId, config.dayIndex),
    }));

  const handleCopy = () => {
    const text = [
      "HS-POS OPERATING REFERENCE — 100 Acrez Holdings, LLC",
      "",
      ...(assigned.includes("state") ? ["RESET: NOTICE → PAUSE → ANCHOR → APPROPRIATE ACTION", ""] : []),
      ...cardData.map(d => `${d.label.toUpperCase()}\n${d.description}\n${d.log || "(not recorded)"}\n`),
      "OPERATING LOOP:",
      "Assess → Regulate → Decide → Enter → Build → Calibrate → Advance or Exit → Review → Update",
    ].join("\n");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "60px 0 100px" }}>
          <button type="button" onClick={onBack} style={{ fontFamily: "'DM Mono', monospace", fontSize: "13px", color: C.muted, cursor: "pointer", marginBottom: "40px", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: 0 }}>
            ← Back
          </button>

          <div style={{ textAlign: "center", marginBottom: "48px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.gold, marginBottom: "16px" }}>
              HS-POS · Operating Reference
            </div>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(32px, 5vw, 48px)", color: C.text, lineHeight: 1.1, fontWeight: 400, marginBottom: "16px" }}>
              Your Reference Card
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: C.muted, lineHeight: 1.7 }}>
              Built from your logs. Screenshot this and keep it accessible.
            </div>
          </div>

          {/* MIRP Reflex */}
          {assigned.includes("state") && <div style={{ background: C.surface, border: `2px solid ${C.gold}`, padding: "20px 24px", marginBottom: "20px", textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "12px" }}>
              {PROFESSIONAL ? "Reset — notice pressure, pause if needed" : "MIRP Reflex — Fire When Spike Detected"}
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "18px", fontWeight: 700, color: C.text, letterSpacing: "0.05em" }}>
              {PROFESSIONAL ? "NOTICE → PAUSE → ANCHOR → APPROPRIATE ACTION" : "NOTICE → DOWNSHIFT → ANCHOR → MOVE"}
            </div>
          </div>}

          {/* Four log-based fields */}
          {cardData.map((d) => (
            <div key={d.moduleId} style={{ background: d.colorDim, border: `1px solid ${d.colorBorder}`, borderLeft: `4px solid ${d.color}`, padding: "20px 24px", marginBottom: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px", gap: "12px", flexWrap: "wrap" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: d.color }}>
                  {d.label}
                </div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", color: C.dim }}>
                  {d.description}
                </div>
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: d.log ? "#D0D8E8" : C.dim, lineHeight: 1.7, fontStyle: d.log ? "normal" : "italic", whiteSpace: "pre-wrap" }}>
                {d.log || "Not recorded — re-run module to add this entry."}
              </div>
            </div>
          ))}

          {/* Operating Loop */}
          <div style={{ background: C.surface, border: `2px solid ${C.border}`, padding: "20px 24px", marginBottom: "24px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "12px" }}>
              Operating Loop
            </div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", color: "#A8B4C8", lineHeight: 1.9 }}>
              Assess → Regulate → Decide → Enter →<br/>Build → Calibrate → Advance or Exit → Review → Update
            </div>
          </div>

          {/* Re-diagnostic reminder */}
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, textAlign: "center", lineHeight: 1.8, marginBottom: "36px" }}>
            Re-run the diagnostic in 30 days.<br/>Impediments shift as the system develops.
          </div>

          {/* Copy button */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" }}>
            <button onClick={handleCopy} style={{ background: copied ? C.done : C.gold, color: C.bg, border: "none", padding: "14px 36px", fontFamily: "'Syne', sans-serif", fontSize: "13px", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", cursor: "pointer", transition: "all 0.2s", width: "100%", maxWidth: "360px" }}>
              {copied ? "✓ Copied to Clipboard" : "Copy Reference Card"}
            </button>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, textAlign: "center" }}>
              Screenshot this screen or copy the text above
            </div>
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Completion Screen
function CompletionScreen({ mod, onContinue, onViewCard, journeyComplete, assignedModules }) {
  const [handoffStatus, setHandoffStatus] = useState("");
  const currentIndex = MODULES.findIndex(m => m.id === mod.id);
  const nextMod = MODULES.slice(currentIndex + 1).find(candidate => assignedModules.includes(candidate.id));
  const completedAt = loadModuleCompletionDate(mod.id);
  const isLast = journeyComplete;

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "80px 0 120px" }}>
          <div style={{ textAlign: "center", marginBottom: "40px" }}>
            <div style={{ width: "72px", height: "72px", borderRadius: "50%", margin: "0 auto 28px", background: mod.colorDim, border: `3px solid ${mod.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "32px", color: mod.color }}>✓</div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.done, marginBottom: "8px" }}>
              {isLast ? "Assigned Arc Complete" : `Module ${mod.number} Installed`}
            </div>
            {completedAt && (
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginBottom: "20px" }}>
                Self-reported gate completed · {formatCompletionDate(completedAt)}
              </div>
            )}
          </div>

          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(36px, 5vw, 52px)", color: C.text, marginBottom: "20px", lineHeight: 1.1, fontWeight: 400, textAlign: "center" }}>
            {`${mod.title} — Installed`}
          </div>

          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.8, textAlign: "center", maxWidth: "480px", margin: "0 auto 40px" }}>
            {isLast
              ? "Your diagnostic-assigned correction arc is complete. The system now carries this work forward as your operating reference."
              : `${mod.title} is no longer a concept you understand. It's a pattern you've demonstrated under real conditions.`}
          </div>

          {/* Next unlock — only when not last */}
          {nextMod && !journeyComplete && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${nextMod.color}`, padding: "22px 26px", marginBottom: "40px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: nextMod.color, marginBottom: "10px" }}>
                Now Unlocked
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.text, fontWeight: 600, marginBottom: "6px" }}>
                Module {nextMod.number}: {nextMod.title}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "14px", color: C.muted, lineHeight: 1.6 }}>
                {nextMod.subtitle}
              </div>
            </div>
          )}

          {/* Full system block — only when last */}
          {isLast && (
            <div style={{ background: C.surface, border: `2px solid ${C.gold}`, padding: "28px", marginBottom: "40px", textAlign: "center" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "14px" }}>
                HS-POS · Full System
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#A8B4C8", lineHeight: 1.8 }}>
                {mod.title} is installed. Re-run the diagnostic in 30 days to determine whether your priority has shifted.
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" }}>
            <BtnPrimary onClick={onContinue} full>
              {isLast ? "Return to Dashboard" : `Begin Module ${nextMod.number}`}
            </BtnPrimary>
            {isLast && onViewCard && (
              <button onClick={onViewCard} style={{ width: "100%", maxWidth: "480px", padding: "14px 24px", background: "transparent", border: `2px solid ${C.gold}`, color: C.gold, fontFamily: "'Syne', sans-serif", fontSize: "13px", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", cursor: "pointer", transition: "all 0.2s" }}>
                View Your Reference Card →
              </button>
            )}
            {isLast && (
              <button
                onClick={() => openPhase3(mod.id, setHandoffStatus)}
                style={{ width: "100%", maxWidth: "480px", padding: "16px 24px", background: C.gold, color: C.bg, border: "none", fontFamily: "'Syne', sans-serif", fontSize: "14px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", cursor: "pointer" }}
              >
                Begin Phase 3 — Calibration Lab →
              </button>
            )}
            {handoffStatus && <p role="status" style={{ color: C.muted, lineHeight: 1.5, textAlign: "center" }}>{handoffStatus}</p>}
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Retry Screen
function RetryScreen({ mod, logs, onBack }) {
  const day6Log = logs && logs[5];
  const day7Log = logs && logs[6];
  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "80px 0 120px" }}>
          <div style={{ textAlign: "center", marginBottom: "48px" }}>
            <Tag color={C.gold} bgColor="transparent" borderColor={C.border}>
              Module {mod.number} — Not Yet Complete
            </Tag>
            <div style={{ 
              fontFamily: "'DM Serif Display', serif", 
              fontSize: "clamp(36px, 5vw, 52px)", 
              color: C.text, 
              lineHeight: 1.3, 
              marginBottom: "20px", 
              marginTop: "28px", 
              fontWeight: 400 
            }}>
              That's not failure. That's data.
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.7 }}>
              Review the evidence below. Identify what broke — detection, execution, or exit — then run the phase again with that specific focus.
            </div>
          </div>

          {day6Log && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${mod.color}`, padding: "18px 22px", marginBottom: "20px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "10px" }}>
                Day 6 — {mod.days[5].title}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                {day6Log}
              </div>
            </div>
          )}

          {day7Log && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${mod.color}`, padding: "18px 22px", marginBottom: "28px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "10px" }}>
                Day 7 — {mod.days[6].title}
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                {day7Log}
              </div>
            </div>
          )}

          <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.gold}`, padding: "18px 22px", marginBottom: "40px" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "10px" }}>
              Diagnostic Question
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "16px", color: "#C8D0E0", lineHeight: 1.7, fontStyle: "italic" }}>
              Reading your own logs above — where did the breakdown actually happen? Detection, execution, or exit?
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <BtnSecondary onClick={onBack}>← Back to Module</BtnSecondary>
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Confirm Re-Run Screen
function ConfirmReRun({ mod, onConfirm, onCancel }) {
  const isState = mod.id === "state";
  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "100px 0 120px", textAlign: "center" }}>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.gold, marginBottom: "28px" }}>
            Confirm Re-Run
          </div>
          <div style={{ 
            fontFamily: "'DM Serif Display', serif", 
            fontSize: "clamp(32px, 5vw, 44px)", 
            color: C.text, 
            lineHeight: 1.3, 
            marginBottom: "20px", 
            fontWeight: 400 
          }}>
            This will erase your record of {mod.title}.
          </div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.7, marginBottom: "28px" }}>
            Your logs, completion date, and progress for this module will be wiped. The module will reopen as a fresh 7-day arc.
          </div>
          {isState && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.gold}`, padding: "16px 20px", marginBottom: "36px", textAlign: "left" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.gold, marginBottom: "8px" }}>
                Important
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.7 }}>
                State is foundational. Re-running State also re-locks Identity, Decision, and Calibration until State is completed again.
              </div>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", alignItems: "center" }}>
            <BtnSecondary onClick={onConfirm} full style={{ borderColor: C.gold, color: C.gold }}>
              Yes — Erase and Re-Run
            </BtnSecondary>
            <BtnPrimary onClick={onCancel} full>
              Cancel
            </BtnPrimary>
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Installed Module View
function InstalledModuleView({ moduleId, onBack, onReRun }) {
  const mod = MODULES.find(m => m.id === moduleId);
  const progress = loadModuleProgress(moduleId);
  const completedAt = loadModuleCompletionDate(moduleId);
  const [expandedDay, setExpandedDay] = useState(null);
  const [confirmReRun, setConfirmReRun] = useState(false);

  if (!mod) {
    return (
      <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
        <Wrap>
          <div style={{ padding: "100px 0", textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(28px, 5vw, 36px)", color: C.text, marginBottom: "20px", fontWeight: 400 }}>Module Not Found</div>
            <BtnSecondary onClick={onBack}>← Back to Modules</BtnSecondary>
          </div>
        </Wrap>
      </div>
    );
  }

  if (confirmReRun) {
    return <ConfirmReRun mod={mod} onConfirm={() => { resetModuleProgress(moduleId); onReRun(moduleId); }} onCancel={() => setConfirmReRun(false)} />;
  }

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "60px 0 100px" }}>
          <button type="button" onClick={onBack} style={{ fontFamily: "'DM Mono', monospace", fontSize: "13px", color: C.muted, cursor: "pointer", marginBottom: "32px", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: 0 }}>
            ← All Modules
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "20px" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: C.doneDim, border: `2px solid ${C.done}`, color: C.done, fontSize: "22px" }}>✓</div>
            <div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.done }}>Marked Installed</div>
              {completedAt && <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginTop: "4px" }}>Self-reported gate completed · {formatCompletionDate(completedAt)}</div>}
            </div>
          </div>

          <Tag color={mod.color} bgColor={mod.colorDim} borderColor={mod.colorBorder}>
            Module {mod.number} · {mod.engine}
          </Tag>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(40px, 6vw, 60px)", color: C.text, marginTop: "20px", marginBottom: "12px", lineHeight: 1.05, fontWeight: 400 }}>
            {mod.title}
          </div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.7, marginBottom: "36px" }}>
            {mod.subtitle}
          </div>

          <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${C.done}`, padding: "16px 20px", marginBottom: "40px", fontFamily: "'Syne', sans-serif", fontSize: "16px", color: "#C8D0E0", lineHeight: 1.7 }}>
            This module is installed. The arc below is now preserved as your reference record.
          </div>

          {mod.phases.map((phase, pi) => (
            <div key={pi} style={{ marginBottom: "28px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "14px", paddingBottom: "10px", borderBottom: `2px solid ${C.border}` }}>
                Phase {String.fromCharCode(65 + pi)} — {phase.name}
              </div>
              {phase.days.map(dayNum => {
                const dayIdx = dayNum - 1;
                const dayData = mod.days[dayIdx];
                const log = progress.logs[dayIdx];
                const isExpanded = expandedDay === dayIdx;
                return (
                  <div key={dayNum} style={{ marginBottom: "8px" }}>
                    <button type="button" onClick={() => setExpandedDay(isExpanded ? null : dayIdx)} style={{ display: "flex", width: "100%", alignItems: "center", gap: "14px", padding: "16px 20px", background: C.doneDim, border: `2px solid ${C.doneBorder}`, cursor: "pointer", transition: "all 0.2s", color: "inherit", textAlign: "left" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: C.doneDim, border: `2px solid ${C.doneBorder}`, fontFamily: "'DM Mono', monospace", fontSize: "12px", color: C.done }}>✓</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "18px", fontWeight: 600, color: C.text }}>{dayData.title}</div>
                        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.dim, marginTop: "4px" }}>Day {dayNum} · Tap to view log</div>
                      </div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "14px", color: C.muted }}>{isExpanded ? "−" : "+"}</div>
                    </button>
                    {isExpanded && log && (
                      <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderTop: "none", borderLeft: `4px solid ${mod.color}`, padding: "16px 20px" }}>
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "13px", color: mod.color, marginBottom: "10px", fontStyle: "italic" }}>{dayData.logPrompt}</div>
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#D0D8E8", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{log}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

          <div style={{ marginTop: "40px", paddingTop: "32px", borderTop: `2px solid ${C.border}`, textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "16px" }}>Module Maintenance</div>
            <BtnSecondary onClick={() => setConfirmReRun(true)}>Re-Run Module</BtnSecondary>
          </div>
        </div>
      </Wrap>
    </div>
  );
}

// Module View (Active Module)
function ModuleView({ moduleId, onBack, onComplete, assignedModules, completedModules }) {
  const mod = MODULES.find(m => m.id === moduleId);
  const initial = loadModuleProgress(moduleId);
  const [currentDay, setCurrentDay] = useState(null);
  const [completedDays, setCompletedDays] = useState(initial.completedDays);
  const [logs, setLogs] = useState(initial.logs);
  const [decisionEvidence, setDecisionEvidence] = useState(initial.decisionEvidence);
  const [view, setView] = useState("overview");
  const [quickLogCount, setQuickLogCount] = useState(() => loadQuickLogCount(moduleId));
  const [showMicroCheckin, setShowMicroCheckin] = useState(false);
  const [microWord, setMicroWord] = useState("");
  const [microSaved, setMicroSaved] = useState(false);

  const daysSince = getDaysSinceLastActivity(moduleId);
  const resumeMessage = getResumeMessage(daysSince, completedDays.length);
  const isHardReset = daysSince > 21 && completedDays.length > 0;

  useEffect(() => {
    saveModuleProgress(moduleId, completedDays, logs, decisionEvidence);
  }, [moduleId, completedDays, logs, decisionEvidence]);

  const handleLog = useCallback((dayIdx, text, counts) => {
    const trimmed = trimLogText(text);
    if (!trimmed) return;
    setLogs(prev => ({ ...prev, [dayIdx]: trimmed }));
    if (moduleId === "decision" && dayIdx === 6) setDecisionEvidence(validDecisionCounts(counts) ? counts : null);
    saveLastActivity(moduleId);
    // Mark day complete immediately when log is saved — not gated on close screen
    setCompletedDays(prev => {
      const isNew = !prev.includes(dayIdx);
      if (!isNew) return prev;
      const updated = [...prev, dayIdx];
      // CRITICAL: Do NOT update Upstash on Day 7 (index 6)
      // Writing dayIndex:6 causes SMS to loop on Day 7 indefinitely
      // Day 7 completion is handled by gate pass and handleComplete
      if (dayIdx < 6) {
        updateUserDayIndex(loadUserPhone(), moduleId, updated.length);
      }
      return updated;
    });
  }, [moduleId]);

  const handleAdvance = useCallback((dayIdx, isQuickLog = false) => {
    if (isQuickLog) {
      const newCount = quickLogCount + 1;
      setQuickLogCount(newCount);
      saveQuickLogCount(moduleId, newCount);
    }
    if (dayIdx === 6) {
      setTimeout(() => { setCurrentDay(null); setView("gate"); }, 300);
      return;
    }
    setTimeout(() => setCurrentDay(dayIdx + 1), 300);
  }, [quickLogCount, moduleId]);

  const handleMicroSave = () => {
    if (microWord.trim().length > 0) {
      saveMicroCheckin(moduleId, microWord.trim());
      setMicroSaved(true);
    }
  };

  if (!mod) {
    return (
      <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
        <Wrap>
          <div style={{ padding: "100px 0", textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(28px, 5vw, 36px)", color: C.text, marginBottom: "20px", fontWeight: 400 }}>Module Not Found</div>
            <BtnSecondary onClick={onBack}>← Back to Modules</BtnSecondary>
          </div>
        </Wrap>
      </div>
    );
  }

  if (isHardReset) {
    return (
      <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
        <Wrap>
          <div style={{ padding: "100px 0", textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: C.gold, marginBottom: "24px" }}>System Reset</div>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(32px, 5vw, 44px)", color: C.text, lineHeight: 1.3, marginBottom: "20px", fontWeight: 400 }}>21 days without a rep.</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.8, marginBottom: "40px", maxWidth: "480px", margin: "0 auto 40px" }}>
              The system requires continuity to install. After 21 days, patterns revert. The arc restarts from State Regulation — the foundation everything else depends on.
            </div>
            <BtnPrimary onClick={() => { resetModuleProgress(moduleId); onBack(); }}>Return to Dashboard</BtnPrimary>
          </div>
        </Wrap>
      </div>
    );
  }

  const allDaysComplete = [0,1,2,3,4,5,6].every(i => completedDays.includes(i));
  const allLogsPresent = [0,1,2,3,4,5,6].every(i => isMeaningfulEvidence(logs[i], 12));
  const gateReady = allDaysComplete && allLogsPresent;
  const journeyComplete = assignedModules.every(id => id === moduleId || completedModules.includes(id));

  if (view === "completion") return (
    <CompletionScreen
      mod={mod}
      assignedModules={assignedModules}
      onContinue={() => { onComplete(moduleId); onBack(); }}
      journeyComplete={journeyComplete}
      onViewCard={journeyComplete
        ? () => setView("referenceCard")
        : undefined}
    />
  );
  if (view === "referenceCard") return <ReferenceCardScreen assignedModules={assignedModules} onBack={() => { onComplete(moduleId); onBack(); }} />;
  if (view === "retry") return <RetryScreen mod={mod} logs={logs} onBack={() => setView("overview")} />;
  if (view === "synthesis") return <SynthesisScreen mod={mod} logs={logs} journeyComplete={journeyComplete} onContinue={() => setView("completion")} />;
  if (view === "gate") return <GateScreen mod={mod} logs={logs} decisionEvidence={decisionEvidence} onPass={() => {
    saveModuleCompletion(moduleId);
    // Write next module Day 0 to Upstash immediately on gate pass
    // This fires before synthesis/completion screens — no navigation required
    const phone = loadUserPhone();
    const remainingAssigned = assignedModules.filter((id) => id !== moduleId && !completedModules.includes(id));
    if (phone) {
      if (remainingAssigned.length) updateUserDayIndex(phone, remainingAssigned[0], 0);
      else updateUserDayIndex(phone, moduleId, 7);
    }
    setView("synthesis");
  }} onRetry={() => setView("retry")} />;
  if (currentDay !== null) return <DayView key={currentDay} mod={mod} dayIndex={currentDay} existingLog={logs[currentDay]} completedDays={completedDays} onLog={handleLog} onBack={() => setCurrentDay(null)} onAdvance={handleAdvance} quickLogCount={quickLogCount} decisionEvidence={decisionEvidence} />;

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: C.bg }}>
      <Wrap>
        <div style={{ padding: "60px 0 100px" }}>
          <button type="button" onClick={onBack} style={{ fontFamily: "'DM Mono', monospace", fontSize: "13px", color: C.muted, cursor: "pointer", marginBottom: "32px", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: 0 }}>
            ← All Modules
          </button>

          {/* Ghost Log / Resume Banner */}
          {resumeMessage && (
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.gold}`, padding: "14px 18px", marginBottom: "24px", fontFamily: "'DM Mono', monospace", fontSize: "12px", color: "#A8B4C8", lineHeight: 1.7 }}>
              {resumeMessage}
            </div>
          )}

          <Tag color={mod.color} bgColor={mod.colorDim} borderColor={mod.colorBorder}>
            Module {mod.number} · {mod.engine}
          </Tag>

          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: "clamp(40px, 6vw, 60px)", color: C.text, marginTop: "20px", marginBottom: "12px", lineHeight: 1.05, fontWeight: 400 }}>
            {mod.title}
          </div>

          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "17px", color: C.muted, lineHeight: 1.7, marginBottom: "28px" }}>
            {mod.subtitle}
          </div>

          {/* Field execution expectation — shown before Day 1 only */}
          {completedDays.length === 0 && (
            <div style={{ background: C.surface, border: `2px solid ${C.border}`, borderLeft: `4px solid ${mod.color}`, padding: "18px 22px", marginBottom: "40px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: mod.color, marginBottom: "10px" }}>
                Before You Begin
              </div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "15px", color: "#C8D0E0", lineHeight: 1.75 }}>
                This module requires live execution in real environments. Each day has a field rep — an actual interaction, not a reflection exercise. Documentation without the rep doesn't install the system. If you don't have an opportunity for a real interaction on a given day, use the Quick Log. But the reps are the work.
              </div>
            </div>
          )}

          {mod.phases.map((phase, pi) => (
            <div key={pi} style={{ marginBottom: "28px" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "14px", paddingBottom: "10px", borderBottom: `2px solid ${C.border}` }}>
                Phase {String.fromCharCode(65 + pi)} — {phase.name}
              </div>
              {phase.days.map(dayNum => {
                const dayIdx = dayNum - 1;
                const dayData = mod.days[dayIdx];
                const isDone = completedDays.includes(dayIdx);
                const isAvailable = dayIdx === 0 || completedDays.includes(dayIdx - 1) || isDone;
                const milestone = TRANSFORMATION_MILESTONES[mod.id]?.[dayIdx] || "";
                return (
                  <button type="button" key={dayNum} disabled={!isAvailable} onClick={() => { if (isAvailable) setCurrentDay(dayIdx); }} style={{ display: "flex", width: "100%", alignItems: "center", gap: "14px", padding: "16px 20px", background: isDone ? C.doneDim : "transparent", border: `2px solid ${isDone ? C.doneBorder : C.border}`, marginBottom: "8px", cursor: isAvailable ? "pointer" : "default", opacity: isAvailable ? 1 : 0.5, transition: "all 0.2s", color: "inherit", textAlign: "left" }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isDone ? C.doneDim : C.surface, border: `2px solid ${isDone ? C.doneBorder : C.border}`, fontFamily: "'DM Mono', monospace", fontSize: "12px", color: isDone ? C.done : C.muted }}>
                      {isDone ? "✓" : dayNum}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: "18px", fontWeight: 600, color: isAvailable ? C.text : C.dim }}>{dayData.title}</div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", color: isDone ? C.done : C.dim, marginTop: "4px", letterSpacing: "0.1em" }}>
                        {isDone ? `✓ ${milestone}` : `Day ${dayNum}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {gateReady && (
            <div style={{ marginTop: "32px" }}>
              <BtnPrimary onClick={() => setView("gate")} full>Progression Gate</BtnPrimary>
            </div>
          )}

          {/* Micro Check-in */}
          <div style={{ marginTop: "48px", paddingTop: "32px", borderTop: `1px solid ${C.border}` }}>
            {!showMicroCheckin && !microSaved && (
              <button type="button" onClick={() => setShowMicroCheckin(true)} style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.muted, cursor: "pointer", letterSpacing: "0.1em", textDecoration: "underline", textDecorationStyle: "dotted", background: "none", border: "none", padding: 0 }}>
                Quick check-in — one word for today
              </button>
            )}
            {showMicroCheckin && !microSaved && (
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "18px 20px" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted, marginBottom: "12px" }}>
                  One word for today — or "none"
                </div>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <input
                    value={microWord}
                    onChange={e => setMicroWord(e.target.value)}
                    placeholder="drift / held / none..."
                    maxLength={20}
                    style={{ flex: 1, background: C.bg, border: `1px solid ${C.border}`, color: C.text, padding: "10px 14px", fontFamily: "'Syne', sans-serif", fontSize: "14px", outline: "none" }}
                  />
                  <button onClick={handleMicroSave} style={{ background: C.dim, border: "none", color: C.text, padding: "10px 18px", fontFamily: "'Syne', sans-serif", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                    Log
                  </button>
                </div>
              </div>
            )}
            {microSaved && (
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", color: C.done, letterSpacing: "0.1em" }}>
                ✓ Check-in logged
              </div>
            )}
          </div>

        </div>
      </Wrap>
    </div>
  );
}

// Main App Component
export default function HSPOSPhase2() {
  const [journey] = useState(() => ensureJourneyState());
  const [screen, setScreen] = useState("entry");
  const [primaryModule, setPrimaryModule] = useState(() => journey.diagnostic.primaryModule);
  const [assignedModules, setAssignedModules] = useState(() => journey.diagnostic.assignedModules);
  const [activeModule, setActiveModule] = useState(null);
  const [completedModules, setCompletedModules] = useState(() => loadCompletedModules());
  const [phoneSetupDone] = useState(() => !!loadUserPhone());

  useEffect(() => {
    const styleTag = document.createElement("style");
    styleTag.textContent = `
      html { 
        scroll-behavior: smooth; 
        -webkit-text-size-adjust: 100%;
        text-size-adjust: 100%;
      }
      html, body, #root {
        margin: 0;
        padding: 0;
        min-height: 100%;
        width: 100%;
        max-width: 100%;
        background: ${C.bg};
        color: ${C.text};
        font-family: 'Syne', sans-serif;
      }
      *, *::before, *::after { box-sizing: border-box; }
      button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, a:focus-visible {
        outline: 2px solid ${C.gold} !important;
        outline-offset: 3px;
      }
      body::before {
        content: '';
        position: fixed;
        inset: 0;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E");
        pointer-events: none;
        z-index: 0;
        opacity: 0.4;
      }
      #root, #root > div {
        width: 100% !important;
        max-width: 100% !important;
        overflow-x: hidden !important;
      }
      @media (max-width: 640px) {
        [style*="max-width"] {
          padding-left: 16px !important;
          padding-right: 16px !important;
        }
        button {
          padding: 12px 20px !important;
          font-size: 13px !important;
        }
        h1 {
          font-size: clamp(40px, 8vw, 64px) !important;
        }
      }
    `;
    document.head.appendChild(styleTag);
    
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=Syne:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(link);
    
    return () => {
      document.head.removeChild(styleTag);
      document.head.removeChild(link);
    };
  }, []);

  useEffect(() => {
    saveCompletedModules(completedModules);
  }, [completedModules]);

  const handleComplete = useCallback((id) => {
    setCompletedModules(prev => prev.includes(id) ? prev : [...prev, id]);
    setActiveModule(null);
    // Second guarantee: write next module Day 0 to Upstash on completion screen confirm
    const phone = loadUserPhone();
    if (phone) updateUserDayIndex(phone, id, 7);
  }, []);

  const handleReRun = useCallback((id) => {
    setCompletedModules(prev => {
      if (id === "state") return [];
      const cutoff = MODULES.findIndex(m => m.id === id);
      return prev.filter(mid => MODULES.findIndex(m => m.id === mid) < cutoff);
    });
  }, []);

  const handleFullReset = useCallback(() => {
    // Wipe entire state object from localStorage
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    // Clear URL params so module param isn't re-read from address bar
    try {
      window.history.replaceState({}, "", window.location.pathname + (PROFESSIONAL ? "?context=professional" : ""));
    } catch (e) {}
    setCompletedModules([]);
    setActiveModule(null);
    setPrimaryModule("state");
    setAssignedModules(["state"]);
    setScreen("entry");
  }, []);

  const handleEnter = useCallback(() => {
    if (!PROFESSIONAL && !PORTFOLIO_RELEASE && !loadUserPhone()) {
      setScreen("phoneSetup");
    } else {
      setScreen("dashboard");
      const alreadyInstalled = completedModules.includes(primaryModule);
      if (assignedModules.includes(primaryModule) && !alreadyInstalled) {
        setActiveModule(primaryModule);
      } else {
        setActiveModule(null);
      }
    }
  }, [primaryModule, assignedModules, completedModules]);

  const handleSelectModule = useCallback((moduleId) => {
    if (!assignedModules.includes(moduleId)) return;
    const state = loadState() || { modules: {}, completedModules: [] };
    state.navigation = { ...(state.navigation || {}), activeModule: moduleId, lastVisitedModule: moduleId };
    saveState(state);
    setActiveModule(moduleId);
  }, [assignedModules]);

  const handlePhoneSetupComplete = useCallback(() => {
    setScreen("dashboard");
    const alreadyInstalled = completedModules.includes(primaryModule);
    setActiveModule(assignedModules.includes(primaryModule) && !alreadyInstalled ? primaryModule : null);
  }, [primaryModule, assignedModules, completedModules]);

  if (journey.storageCorrupt) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, color: C.text, padding: "80px 24px" }}>
        <AccessCodeGate />
        <h2>Saved Phase 2 records could not be read</h2>
        <p style={{ maxWidth: "520px", lineHeight: 1.7, color: C.muted }}>Existing records were left unchanged and were not overwritten. You can close this tab and restore from a backup, or confirm that you want to start a new session.</p>
        <BtnPrimary onClick={() => {
          phase2StorageBlocked = false;
          try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) {}
          window.location.reload();
        }}>Start a new session →</BtnPrimary>
      </div>
    );
  }
  let view = <ModuleSelect primaryModule={primaryModule} assignedModules={assignedModules} completedModules={completedModules} onSelect={handleSelectModule} onViewCard={() => setScreen("referenceCard")} onFullReset={handleFullReset} />;
  if (screen === "entry") view = <EntryScreen onEnter={handleEnter} />;
  else if (screen === "phoneSetup" && !PORTFOLIO_RELEASE) view = <PhoneSetupScreen onComplete={handlePhoneSetupComplete} />;
  else if (screen === "referenceCard") view = <ReferenceCardScreen assignedModules={assignedModules} onBack={() => setScreen("dashboard")} />;
  else if (activeModule) {
    const isInstalled = completedModules.includes(activeModule);
    view = isInstalled
      ? <InstalledModuleView moduleId={activeModule} onBack={() => setActiveModule(null)} onReRun={handleReRun} />
      : <ModuleView moduleId={activeModule} assignedModules={assignedModules} completedModules={completedModules} onBack={() => setActiveModule(null)} onComplete={handleComplete} />;
  }
  return (
    <>
      <AccessCodeGate />
      {view}
    </>
  );
}
