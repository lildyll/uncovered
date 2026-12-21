export type SpicyQuestionType = "yes_no" | "player_choice";

export type PartyQuestionType =
  | "would_you_rather"
  | "never_have_i_ever"
  | "how_many_shots"
  | "most_likely"
  | "spicy";

export type QuestionType = SpicyQuestionType | PartyQuestionType;

export type GamePhase = "lobby" | "question" | "results" | "finished";

export type TruthOrDareStage = "truth" | "dare" | "everyone" | "play";
export type TruthOrDareItemType = "truth" | "dare" | "everyone";

export type ParanoiaPhase = "setup" | "turn" | "reveal";

export type FoolMeOncePhase =
  | "truth_entry"
  | "bluff"
  | "vote"
  | "reveal"
  | "round_scores"
  | "final_scores";

export type Player = {
  id: string;
  room_id: string;
  name: string;
  score: number;
  trophy_count?: number;
  created_at?: string;
  photo_path?: string | null;
};

export type TestConfig = {
  trustBehavior?: "random" | "trust" | "protect" | "one" | "mixed";
  passBehavior?: "random" | "pass" | "heat" | "answer";
  rouletteOutcome?: "random" | "red" | "black" | "green";
  speed: "instant" | "random" | "slow" | "simultaneous";
  outcome: "random" | "unanimous" | "split";
  reveal: "normal" | "uncovered" | "anonymous";
  questionType: "random" | PartyQuestionType;
};

export type Room = {
  is_test_room?: boolean;
  test_config?: TestConfig | null;
  test_bot_ids?: string[];
  test_game_session?: string | null;
  id: string;
  code: string;
  selected_game: "spicy" | "party" | "truth_or_dare" | "fool_me_once" | "paranoia" | "on_the_spot" | "busted" | "wheel_of_secrets" | "red_or_black" | "undercover" | "pass_that" | "trust_fall" | null;
  trust_fall_per?: number;
  trust_fall_state?: import("./trust-fall").TrustFallState | null;
  pass_that_per?: number;
  pass_that_state?: import("./pass-that").PassThatState | null;
  undercover_state?: import("./undercover").UndercoverState;
  red_black_rounds?: number;
  red_black_state?: import("./red-or-black").RedBlackState;
  wheel_per?: number;
  wheel_state?: import("./wheel-of-secrets").WheelState;
  busted_rounds?: number;
  busted_state?: import("./busted").BustedState;
  spot_turns?: number;
  spot_state?: { phase: "answer" | "guess" | "results"; subject: string; session: string; total: number; submitted: string[]; actual?: string; counts?: Record<string, number>; guesses?: { player_id: string; answer: string }[] };
  game_started: boolean;
  game_phase: GamePhase;
  current_round: number;
  game_total_rounds?: number;
  game_uncovered_frequency?: "low" | "normal" | "chaos";
  game_anonymous_only?: boolean;
  trophy_phase?: boolean;
  game_trophies?: GameTrophy[];
  current_question: string | null;
  current_question_type: QuestionType | null;
  option_one: string | null;
  option_two: string | null;
  used_spicy_question_ids: string[];
  uncovered_rounds: number[];
  current_result_uncovered: boolean;
  used_party_question_ids: string[];
  party_question_type_order: PartyQuestionType[];
  truth_or_dare_stage: TruthOrDareStage;
  truth_or_dare_item_order: string[];
  truth_or_dare_current_index: number;
  truth_or_dare_current_item_id: string | null;
  truth_or_dare_reveal_item_ids: string[];

  paranoia_phase: ParanoiaPhase;
  paranoia_turn_order: string[];
  paranoia_turn_player_order: string[];
  paranoia_current_index: number;
  paranoia_current_question_id: string | null;
  paranoia_current_player_id: string | null;
  paranoia_reveal: boolean;
  paranoia_stage: 1 | 2;
  paranoia_assignments: Record<string, string>;
  paranoia_no_reveal_streak?: number;
  paranoia_aftershock_enabled?: boolean;
  paranoia_hidden?: { questionId: string; playerId: string; stage: number }[];
  paranoia_aftershock_pick?: { questionId: string; playerId: string; stage: number } | null;
  paranoia_aftershock_at?: string | null;

  fool_me_once_phase: FoolMeOncePhase;
  fool_me_once_round_order: string[];
  fool_me_once_current_index: number;
  fool_me_once_current_round_id: string | null;
};

export type SpicyQuestion = {
  id: string;
  type: SpicyQuestionType;
  prompt: string;
};

export type PartyQuestion = {
  id: string;
  type: PartyQuestionType;
  prompt: string;
  option_one: string | null;
  option_two: string | null;
};

export type GameAnswer = {
  id: string;
  room_id: string;
  player_id: string;
  round: number;
  answer: string;
  created_at?: string;
};

export type TruthOrDareItem = {
  id: string;
  room_id: string;
  author_player_id: string;
  type: TruthOrDareItemType;
  prompt: string;
  target_player_id: string | null;
  created_at?: string;
};

export type TruthOrDareAnswer = {
  id: string;
  room_id: string;
  item_id: string;
  player_id: string;
  answer: string;
  created_at?: string;
};


export type FoolMeOncePrompt = {
  id: string;
  prompt: string;
};

export type FoolMeOnceRound = {
  id: string;
  room_id: string;
  round_number: number;
  subject_player_id: string;
  prompt_id: string;
  real_answer: string | null;
  choice_order: string[];
  referenced_player_id: string | null;
  created_at?: string;
};

export type FoolMeOnceBluff = {
  id: string;
  round_id: string;
  player_id: string;
  answer: string;
  created_at?: string;
};

export type FoolMeOnceVote = {
  id: string;
  round_id: string;
  player_id: string;
  chosen_kind: "truth" | "bluff";
  chosen_bluff_id: string | null;
  created_at?: string;
};

export type ParanoiaQuestion = {
  id: string;
  room_id: string;
  author_player_id: string;
  question: string;
  stage: number;
  target_player_id: string | null;
  created_at?: string;
};

export type GameTrophy = { id: string; title: string; playerId: string; description: string };
