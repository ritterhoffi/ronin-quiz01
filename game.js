const { createApp } = Vue;

const APP_CONFIG = window.APP_CONFIG || {};
const SUPABASE_URL = APP_CONFIG.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = APP_CONFIG.SUPABASE_ANON_KEY || "";
const BOT_USERNAME = APP_CONFIG.BOT_USERNAME || "RoninQuizBot";

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("Не найден config.js с настройками Supabase!");
}

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Симметричная сотовая сетка 2-3-2 для PvP-карты
const BOARD_GRAPH = {
  castle_1: [1, 2],
  1: ["castle_1", 2, 3, 4],
  2: ["castle_1", 1, 4, 5],
  3: [1, 4, 6],
  4: [1, 2, 3, 5, 6, 7],
  5: [2, 4, 7],
  6: [3, 4, 7, "castle_2"],
  7: [4, 5, 6, "castle_2"],
  castle_2: [6, 7],
};

// Короткие названия 7 провинций для щитов на поле боя
const PROVINCE_NAMES = {
  1: "Тотоми",
  2: "Мусаси",
  3: "Этиго",
  4: "Синано",
  5: "Кага",
  6: "Муцу",
  7: "Дэва",
};

const ALL_CATEGORY_IDS = [
  "concepts",
  "influence",
  "math",
  "history",
  "geography",
  "biology",
  "physics",
  "psychology",
  "sport",
  "art",
  "logic",
  "philosophy",
  "tech",
];

// Пороги открытия 7 подтем внутри одной темы (по числу изученных вопросов в этой теме)
const SUBTOPIC_UNLOCK_THRESHOLDS = [0, 0, 10, 20, 35, 50, 70];

const SUBTOPICS_BY_CATEGORY = {
  concepts: [
    "Когнитивные искажения",
    "Логические уловки",
    "Философские бритвы и мысленные эксперименты",
    "Теория игр и принятие решений",
    "Исторические механизмы",
  ],
  influence: [
    "Манипуляции и защита",
    "Тактики переговоров",
    "Уловки маркетинга и продаж",
    "Лидерство и командная динамика",
    "Ошибки в общении и спорах",
  ],
  math: [
    "Арифметика и числа",
    "Алгебра",
    "Геометрия",
    "Логика и комбинаторика",
    "Теория вероятностей",
    "Математический анализ",
    "Криптография и шифры",
  ],
  history: [
    "История России",
    "Древний мир",
    "Средневековье",
    "Новое время",
    "Новейшая история",
    "Великие открытия",
    "Полководцы и битвы",
  ],
  geography: [
    "Страны и столицы",
    "Горы, реки и океаны",
    "Климат и природные зоны",
    "Народы и культуры",
    "Экономическая география",
    "Чудеса света и рекорды",
    "Картография и навигация",
  ],
  biology: [
    "Генетика и ДНК",
    "Анатомия человека",
    "Эволюция и отбор",
    "Зоология и мир животных",
    "Ботаника и экосистемы",
    "Микробиология и вирусы",
    "Нейробиология и мозг",
  ],
  physics: [
    "Механика",
    "Термодинамика",
    "Электричество и магнетизм",
    "Оптика и волны",
    "Астрофизика и кванты",
    "Ядерная физика",
    "Теория относительности",
  ],
  psychology: [
    "Память и внимание",
    "Эмоции и мотивация",
    "Когнитивные искажения",
    "Социальная психология",
    "Психология личности",
    "Нейропсихология",
    "Психология переговоров",
  ],
  sport: [
    "Футбол",
    "Олимпийские игры",
    "Единоборства",
    "Баскетбол",
    "Теннис",
    "Авто- и мотоспорт",
    "Зимние виды спорта",
  ],
  art: [
    "Живопись",
    "Скульптура и архитектура",
    "Литература",
    "Мифология",
    "Кино и театр",
    "Музыка",
    "Шедевры мировой культуры",
  ],
  logic: [
    "Загадки и головоломки",
    "Ребусы и шифры",
    "Логические задачи",
    "Вопросы на эрудицию",
    "Закономерности и числа",
    "Парадоксы мышления",
    "Стратегия и тактика",
  ],
  philosophy: [
    "Античная мудрость",
    "Этика и мораль",
    "Логика и познание",
    "Восточная философия",
    "Философия Нового времени",
    "Экзистенциализм",
    "Философия науки и сознания",
  ],
  tech: [
    "История компьютеров",
    "Искусственный интеллект",
    "Космонавтика и ракеты",
    "Робототехника и механика",
    "Интернет и кибербезопасность",
    "Энергетика будущего",
    "Великие изобретения",
  ],
};

createApp({
  data() {
    return {
      screen: "hub",
      isInputFocused: false,
      hallOfFameTab: "crests", // 'crests' | 'frames'
      tgAvatarUrl: null,
      showNickModal: false,
      nickInput: "",
      showCrestPicker: false,
      hasUnseenAchievement: false,
      hasUnseenFrame: false,
      unlockModalData: null,
      seenUnlockedTopics: [],
      seenUnlockedSubtopics: [],
      toastAchievement: null,
      user: {
        telegram_id: 999999,
        display_name: "Ронин",
        level: 1,
        xp: 0,
        rating: 1000,
        equipped_achievement: null,
        equipped_frame: null,
      },
      stats: {
        soloCorrectTotal: 0,
        towersCompleted: 0,
        pvpWins: 0,
        maxCellsCaptured: 0,
      },
      recentOpponents: [],
      buildings: [
        {
          id: "concepts",
          name: "База концепций",
          icon: "🧠",
          unlockLevel: 1,
          shortDesc: "Кейсы: искажения, уловки, теория игр",
          desc: "Разбор реальных ситуаций: угадайте, какой психологический эффект, уловка или принцип сработал",
        },
        {
          id: "influence",
          name: "Кодекс влияния",
          icon: "🎭",
          unlockLevel: 1,
          shortDesc: "Кейсы: переговоры, манипуляции, продажи",
          desc: "Живые ситуации из общения и бизнеса: распознайте приём влияния, уловку или тактику переговоров",
        },
        {
          id: "math",
          name: "Математика",
          icon: "🔭",
          unlockLevel: 1,
          shortDesc: "Числа, логика и вероятности",
          desc: "Точные науки, законы чисел, геометрия, анализ и комбинаторные задачи",
        },
        {
          id: "history",
          name: "История",
          icon: "📜",
          unlockLevel: 1,
          shortDesc: "Россия, эпохи и великие битвы",
          desc: "История России, древние цивилизации, средневековье и новейшее время",
        },
        {
          id: "geography",
          name: "География",
          icon: "🌍",
          unlockLevel: 1,
          shortDesc: "Страны, океаны и рекорды",
          desc: "Континенты, столицы мира, природные стихии и культурное многообразие",
        },
        {
          id: "biology",
          name: "Биология",
          icon: "🧬",
          unlockLevel: 1,
          shortDesc: "Генетика, эволюция и природа",
          desc: "Строение живых организмов, тайны ДНК, экосистемы и нейробиология",
        },
        {
          id: "physics",
          name: "Физика",
          icon: "⚙️",
          unlockLevel: 5,
          shortDesc: "Силы, энергия и кванты",
          desc: "Законы механики, электричество, оптика, космос и строение материи",
        },
        {
          id: "psychology",
          name: "Психология",
          icon: "🦊",
          unlockLevel: 5,
          shortDesc: "Разум, память и поведение",
          desc: "Когнитивные искажения, нейропсихология и тайны человеческого мышления",
        },
        {
          id: "sport",
          name: "Спорт",
          icon: "🏅",
          unlockLevel: 5,
          shortDesc: "Футбол, Олимпиада и единоборства",
          desc: "Великие турниры, рекорды, легенды футбола, баскетбола и боевых искусств",
        },
        {
          id: "art",
          name: "Искусство",
          icon: "🎨",
          unlockLevel: 7,
          shortDesc: "Живопись, мифы и литература",
          desc: "Шедевры живописи, архитектуры, литературы, мифологии, кино и музыки",
        },
        {
          id: "logic",
          name: "Логика",
          icon: "🧩",
          unlockLevel: 7,
          shortDesc: "Загадки, шифры и эрудиция",
          desc: "Головоломки, ребусы, парадоксы мышления и задачи на смекалку",
        },
        {
          id: "philosophy",
          name: "Философия",
          icon: "⛩️",
          unlockLevel: 10,
          shortDesc: "Мудрость, этика и познание",
          desc: "Античные школы, восточные учения и поиск фундаментальных истин",
        },
        {
          id: "tech",
          name: "Технологии",
          icon: "💻",
          unlockLevel: 10,
          shortDesc: "ИИ, космос и изобретения",
          desc: "От первых механизмов до нейросетей, робототехники и освоения космоса",
        },
      ],
      activeBuilding: null,
      activeBuildingSubtopics: [],
      scrolls: {
        cut: 2,
        wind: 1,
        shield: 1,
      },
      solo: {
        subtopicName: "",
        questions: [],
        reservePool: [],
        floor: 1,
        hearts: 3,
        streak: 0,
        answered: false,
        selectedOption: null,
        numberInput: "",
        isCorrect: false,
        completedFloors: 0,
        earnedXp: 0,
        hiddenOptions: [],
        shieldActive: false,
        shieldSaved: false,
        questionBonusXp: 0,
        questionRewardScroll: false,
        eventModal: null,
        perfectRewardText: "",
        showDetails: false,
      },
      pvp: {
        mode: "random",
        liteMode: false,
        selectedCategories: [...ALL_CATEGORY_IDS],
        joinCodeInput: "",
        waitingRoom: false,
        match: null,
        channel: null,
        sessionUsedQuestionIds: [],
        p1Name: "Лазурный клан",
        p1Level: 1,
        p1Rating: 1000,
        p2Name: "Пурпурный клан",
        p2Level: 1,
        p2Rating: 1000,
        phase: "select",
        timer: 20,
        timerInterval: null,
        safetyTimeout: null,
        myChoice: null,
        highlightedTarget: null,
        enemyCapturingCell: null,
        announceTitle: "",
        announceSubtitle: "",
        bannerAlertClass: "",
        activeQuestion: null,
        currentDuelTitle: "",
        isSpectator: false,
        spectatorSeenAnswer: null,
        questionStartTime: 0,
        myAnswer: null,
        myAnswerTime: 0,
        myNumberInput: "",
        revealStatusText: "",
        duelRevealData: null,
        roundSummaryText: "",
        castleHitAnim: false,
        drawOfferedByMe: false,
        iWon: false,
        isDraw: false,
        finishReasonText: "",
        isProcessingRound: false,
        finishHandled: false,
      },
    };
  },
  computed: {
    isMainNavScreen() {
      return ["hub", "pvp_lobby", "achievements"].includes(this.screen);
    },
    hasAnyNewTopicOrSubtopic() {
      return this.buildings.some((b) => this.hasTopicNotification(b));
    },
    nextLevelXp() {
      return Math.round(100 * Math.pow(this.user.level, 1.5));
    },
    xpPercent() {
      return Math.min(100, Math.round((this.user.xp / this.nextLevelXp) * 100));
    },
    achievementsList() {
      const distinctCatsVisited = this.buildings.filter((b) => {
        const seen = JSON.parse(
          localStorage.getItem(
            `seen_questions_${this.user.telegram_id}_${b.id}`,
          ) || "[]",
        );
        return seen.length > 0;
      }).length;

      return [
        {
          id: "first_step",
          icon: "🎋",
          title: "Первый шаг ученика",
          desc: "Дайте 1 правильный ответ в любой теме",
          current: this.stats.soloCorrectTotal,
          target: 1,
          unlocked: this.stats.soloCorrectTotal >= 1,
        },
        {
          id: "tower_master",
          icon: "🏔️",
          title: "Покоритель вершины",
          desc: "Пройдите подтему из 10 вопросов без потери всех жизней",
          current: this.stats.towersCompleted,
          target: 1,
          unlocked: this.stats.towersCompleted >= 1,
        },
        {
          id: "polymath",
          icon: "📜",
          title: "Мудрец всех путей",
          desc: "Изучите хотя бы по 1 вопросу во всех дисциплинах",
          current: distinctCatsVisited,
          target: this.buildings.length,
          unlocked: distinctCatsVisited >= this.buildings.length,
        },
        {
          id: "first_duel_win",
          icon: "⚔️",
          title: "Клинок Сёгуна",
          desc: "Одержите первую победу в PvP-дуэли",
          current: this.stats.pvpWins,
          target: 1,
          unlocked: this.stats.pvpWins >= 1,
        },
        {
          id: "conqueror",
          icon: "🚩",
          title: "Завоеватель земель",
          desc: "Удерживайте 5 или более территорий в одном бою",
          current: this.stats.maxCellsCaptured,
          target: 5,
          unlocked: this.stats.maxCellsCaptured >= 5,
        },
        {
          id: "architect",
          icon: "🔥",
          title: "Мастер закалки",
          desc: "Достигните 5-го уровня в испытаниях и дуэлях",
          current: this.user.level,
          target: 5,
          unlocked: this.user.level >= 5,
        },
      ];
    },
    avatarFramesList() {
      const achMap = {};
      this.achievementsList.forEach((a) => {
        achMap[a.id] = a;
      });

      const definitions = [
        {
          id: "jade_bamboo",
          achId: "first_step",
          title: "Нефритовый бамбук",
          desc: "Спокойный зелёный ореол ученика на пути знаний",
        },
        {
          id: "imperial_gold",
          achId: "tower_master",
          title: "Золото Императора",
          desc: "Сияющая золотая оправа для покорителей вершин",
        },
        {
          id: "eight_paths",
          achId: "polymath",
          title: "Аметист Одиннадцати Путей",
          desc: "Мистическое пурпурное свечение мудреца",
        },
        {
          id: "shogun_crimson",
          achId: "first_duel_win",
          title: "Киноварь Сёгуна",
          desc: "Алый боевой контур победителя дуэлей",
        },
        {
          id: "azure_conqueror",
          achId: "conqueror",
          title: "Лазурный стяг",
          desc: "Небесный ореол полководца, захватившего провинции",
        },
        {
          id: "forged_flame",
          achId: "architect",
          title: "Пламя закалки",
          desc: "Огненно-золотой обвод закалённого мастера",
        },
      ];

      return definitions.map((d) => {
        const req = achMap[d.achId];
        return {
          ...d,
          reqTitle: req ? req.title : "",
          unlocked: Boolean(req?.unlocked),
        };
      });
    },
    unlockedAchievements() {
      return this.achievementsList.filter((a) => a.unlocked);
    },
    unlockedCount() {
      return this.unlockedAchievements.length;
    },
    equippedAchievement() {
      if (!this.user.equipped_achievement) return null;
      return (
        this.unlockedAchievements.find(
          (a) => a.id === this.user.equipped_achievement,
        ) || null
      );
    },
    equippedFrame() {
      if (!this.user.equipped_frame) return null;
      return (
        this.avatarFramesList.find(
          (f) => f.id === this.user.equipped_frame && f.unlocked,
        ) || null
      );
    },
    currentQuestion() {
      return this.solo.questions[this.solo.floor - 1] || null;
    },
    soloMultiplier() {
      if (this.solo.streak >= 5) return 2;
      if (this.solo.streak >= 3) return 1.5;
      return 1;
    },
    isGuardianFloor() {
      return (
        this.solo.questions.length > 0 &&
        this.solo.floor === this.solo.questions.length
      );
    },
    myPlayerNum() {
      if (!this.pvp.match) return 1;
      return Number(this.pvp.match.player1_id) === Number(this.user.telegram_id)
        ? 1
        : 2;
    },
    enemyPlayerNum() {
      return this.myPlayerNum === 1 ? 2 : 1;
    },
    myCastleHp() {
      if (!this.pvp.match) return 3;
      return this.myPlayerNum === 1
        ? this.pvp.match.player1_hp
        : this.pvp.match.player2_hp;
    },
    enemyCastleHp() {
      if (!this.pvp.match) return 3;
      return this.enemyPlayerNum === 1
        ? this.pvp.match.player1_hp
        : this.pvp.match.player2_hp;
    },
    enemyDisplayName() {
      return this.enemyPlayerNum === 1 ? this.pvp.p1Name : this.pvp.p2Name;
    },
    enemyLevel() {
      return this.enemyPlayerNum === 1 ? this.pvp.p1Level : this.pvp.p2Level;
    },
    enemyRating() {
      return this.enemyPlayerNum === 1 ? this.pvp.p1Rating : this.pvp.p2Rating;
    },
    myCastleKey() {
      return this.myPlayerNum === 1 ? "castle_1" : "castle_2";
    },
    enemyCastleKey() {
      return this.enemyPlayerNum === 1 ? "castle_1" : "castle_2";
    },
    orientedBoardRows() {
      if (this.myPlayerNum === 1) {
        return [
          [6, 7],
          [3, 4, 5],
          [1, 2],
        ];
      }
      return [
        [1, 2],
        [5, 4, 3],
        [7, 6],
      ];
    },
    isMyTurnToAttack() {
      return (
        Number(this.pvp.match?.attacker_id) === Number(this.user.telegram_id)
      );
    },
    isMyTurnToPick() {
      if (!this.pvp.match || this.pvp.phase !== "select") return false;
      return this.isMyTurnToAttack;
    },
    availableTargets() {
      if (!this.isMyTurnToPick) return [];

      const board = this.pvp.match.board_state;
      const myNum = this.myPlayerNum;
      const enemyNum = this.enemyPlayerNum;

      const myNodes = [myNum === 1 ? "castle_1" : "castle_2"];
      board.forEach((c) => {
        if (c.owner === myNum) myNodes.push(c.id);
      });

      const neighbors = new Set();
      myNodes.forEach((node) => {
        (BOARD_GRAPH[node] || []).forEach((n) => neighbors.add(n));
      });

      const targets = [];
      neighbors.forEach((target) => {
        if (target === "castle_1" || target === "castle_2") {
          const targetCastleOwner = target === "castle_1" ? 1 : 2;
          if (targetCastleOwner === enemyNum) {
            targets.push(target);
          }
        } else {
          const cell = board.find((c) => c.id === target);
          if (cell && cell.owner !== myNum) {
            targets.push(target);
          }
        }
      });

      return targets;
    },
    canAttackEnemyCastle() {
      return (
        !this.pvp.myChoice &&
        this.availableTargets.includes(this.enemyCastleKey)
      );
    },
    hasIncomingDrawOffer() {
      const offerBy = this.pvp.match?.current_round?.draw_offer_by;
      return offerBy && Number(offerBy) !== Number(this.user.telegram_id);
    },
  },
  watch: {
    screen(newScreen) {
      document.body.style.overflow =
        newScreen === "pvp_battle" || newScreen === "building_detail"
          ? "hidden"
          : "";

      const tgBack = window.Telegram?.WebApp?.BackButton;
      if (tgBack) {
        if (["building_detail", "solo", "solo_result"].includes(newScreen)) {
          tgBack.show();
        } else {
          tgBack.hide();
        }
      }
    },
  },
  async mounted() {
    await this.initTelegramAndUser();
    this.loadLocalProgress();

    const urlParams = new URLSearchParams(window.location.search);
    const startParam =
      window.Telegram?.WebApp?.initDataUnsafe?.start_param ||
      urlParams.get("tgWebAppStartParam") ||
      urlParams.get("startapp");

    if (startParam && startParam.startsWith("join_")) {
      const code = startParam.replace("join_", "").trim();
      if (code.length === 4) {
        this.screen = "pvp_lobby";
        this.pvp.joinCodeInput = code;
        await this.joinPvpRoom();
      }
    }
    const tgBack = window.Telegram?.WebApp?.BackButton;
    if (tgBack) {
      tgBack.onClick(() => this.handleTgBack());
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.handleTgBack();
    });
  },
  methods: {
    getProvinceName(cellId) {
      return PROVINCE_NAMES[cellId] || String(cellId);
    },

    getCategoryName(catId) {
      const found = this.buildings.find((b) => b.id === catId);
      return found ? found.name : catId;
    },

    shuffleQuestionOptions(q) {
      if (!q || q.type !== "choice" || !Array.isArray(q.options)) return q;
      const opts = [...q.options];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
      }
      return { ...q, options: opts };
    },

    switchMainTab(tab) {
      if (tab === "achievements") this.hasUnseenAchievement = false;
      if (tab === "pvp_lobby") {
        this.pvp.waitingRoom = false;
        this.pvp.finishHandled = false;
      }
      this.screen = tab;
    },

    loadLocalProgress() {
      const uid = this.user.telegram_id;
      const savedStats = JSON.parse(
        localStorage.getItem(`stats_${uid}`) || "null",
      );
      if (savedStats) this.stats = { ...this.stats, ...savedStats };

      const savedOpponents = JSON.parse(
        localStorage.getItem(`opponents_${uid}`) || "[]",
      );
      this.recentOpponents = savedOpponents;

      const equipped = localStorage.getItem(`equipped_ach_${uid}`);
      if (equipped) this.user.equipped_achievement = equipped;

      const equippedFrame = localStorage.getItem(`equipped_frame_${uid}`);
      if (equippedFrame) this.user.equipped_frame = equippedFrame;

      const savedSeenTopics = JSON.parse(
        localStorage.getItem(`seen_topics_${uid}`) || "null",
      );
      if (savedSeenTopics) {
        this.seenUnlockedTopics = savedSeenTopics;
      } else {
        this.seenUnlockedTopics = this.buildings
          .filter((b) => this.isBuildingUnlocked(b))
          .map((b) => b.id);
        localStorage.setItem(
          `seen_topics_${uid}`,
          JSON.stringify(this.seenUnlockedTopics),
        );
      }

      this.seenUnlockedSubtopics = JSON.parse(
        localStorage.getItem(`seen_subtopics_${uid}`) || "[]",
      );

      const savedScrolls = JSON.parse(
        localStorage.getItem(`scrolls_${uid}`) || "null",
      );
      if (savedScrolls) {
        this.scrolls = { cut: 0, wind: 0, shield: 0, ...savedScrolls };
      }
    },

    saveScrolls() {
      localStorage.setItem(
        `scrolls_${this.user.telegram_id}`,
        JSON.stringify(this.scrolls),
      );
    },

    grantRandomScroll() {
      const types = [
        { key: "cut", name: "⚔️ Свиток Рассечения (50/50)" },
        { key: "wind", name: "👁️ Свиток Ветра (Замена)" },
        { key: "shield", name: "🛡️ Свиток Стойкости (Щит)" },
      ];
      const pick = types[Math.floor(Math.random() * types.length)];
      this.scrolls[pick.key] = (this.scrolls[pick.key] || 0) + 1;
      this.saveScrolls();
      return pick;
    },

    useScroll(type) {
      if (
        this.solo.answered ||
        this.solo.eventModal ||
        !this.currentQuestion ||
        (this.scrolls[type] || 0) <= 0
      ) {
        return;
      }

      if (type === "cut") {
        if (
          this.currentQuestion.type !== "choice" ||
          this.solo.hiddenOptions.length > 0
        ) {
          return;
        }
        const wrongOpts = (this.currentQuestion.options || []).filter(
          (o) => o !== this.currentQuestion.correct_answer,
        );
        const toHide = [...wrongOpts]
          .sort(() => 0.5 - Math.random())
          .slice(0, 2);
        this.solo.hiddenOptions = toHide;
        this.scrolls.cut--;
        this.saveScrolls();
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
      } else if (type === "wind") {
        const usedIds = new Set(this.solo.questions.map((q) => q.id));
        const replacement = this.solo.reservePool.find(
          (q) => !usedIds.has(q.id),
        );
        if (!replacement) {
          alert("В этой подтеме не осталось запасных вопросов для замены.");
          return;
        }
        this.solo.questions.splice(
          this.solo.floor - 1,
          1,
          this.shuffleQuestionOptions(replacement),
        );
        this.solo.hiddenOptions = [];
        this.solo.numberInput = "";
        this.solo.showDetails = false;
        this.scrolls.wind--;
        this.saveScrolls();
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
      } else if (type === "shield") {
        if (this.solo.shieldActive) return;
        this.solo.shieldActive = true;
        this.scrolls.shield--;
        this.saveScrolls();
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
      }
    },

    chooseForkPath(pathType) {
      const nextIdx = this.solo.floor; // 0-based index of upcoming question (floor will be incremented)
      const usedIds = new Set(this.solo.questions.map((q) => q.id));

      if (pathType === "safe") {
        const easyQ = this.solo.reservePool.find(
          (q) => !usedIds.has(q.id) && (q.difficulty || 1) === 1,
        );
        if (easyQ && this.solo.questions[nextIdx]) {
          this.solo.questions.splice(nextIdx, 1, this.shuffleQuestionOptions(easyQ));
        }
        this.solo.questionBonusXp = 0;
        this.solo.questionRewardScroll = false;
      } else {
        const hardQ = this.solo.reservePool.find(
          (q) => !usedIds.has(q.id) && (q.difficulty || 1) >= 3,
        );
        if (hardQ && this.solo.questions[nextIdx]) {
          this.solo.questions.splice(nextIdx, 1, this.shuffleQuestionOptions(hardQ));
        }
        this.solo.questionBonusXp = 20; // +20 сверх базы = 30 XP
        this.solo.questionRewardScroll = true;
      }

      this.solo.eventModal = null;
      this.advanceToNextFloor();
    },

    pickShojiDoor(doorIdx) {
      if (!this.solo.eventModal || this.solo.eventModal.picked !== null) return;
      const outcome = this.solo.eventModal.outcomes[doorIdx];
      this.solo.eventModal.picked = doorIdx;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");

      if (outcome === "tea") {
        if (this.solo.hearts < 3) {
          this.solo.hearts++;
          this.solo.eventModal.resultIcon = "🍵";
          this.solo.eventModal.resultTitle = "Чайная комната";
          this.solo.eventModal.resultText =
            "Вы отдохнули с зелёным чаем и восстановили +1 ❤️!";
        } else {
          this.solo.earnedXp += 15;
          this.awardXp(15);
          this.solo.eventModal.resultIcon = "🍵";
          this.solo.eventModal.resultTitle = "Чайная комната";
          this.solo.eventModal.resultText =
            "Жизни полны! Спокойствие духа принесло +15 XP.";
        }
      } else if (outcome === "scroll") {
        const gained = this.grantRandomScroll();
        this.solo.eventModal.resultIcon = "📜";
        this.solo.eventModal.resultTitle = "Тайник со свитком";
        this.solo.eventModal.resultText = `Вы нашли: ${gained.name}!`;
      } else {
        const nextIdx = this.solo.floor;
        const usedIds = new Set(this.solo.questions.map((q) => q.id));
        const ambushQ =
          this.solo.reservePool.find(
            (q) => !usedIds.has(q.id) && (q.difficulty || 1) >= 3,
          ) || this.solo.reservePool.find((q) => !usedIds.has(q.id));
        if (ambushQ && this.solo.questions[nextIdx]) {
          this.solo.questions.splice(nextIdx, 1, this.shuffleQuestionOptions(ambushQ));
        }
        this.solo.questionBonusXp = 15;
        this.solo.eventModal.resultIcon = "👹";
        this.solo.eventModal.resultTitle = "Засада!";
        this.solo.eventModal.resultText =
          "Впереди сложный противник. Победа принесёт +15 бонусного XP!";
      }
    },

    closeDoorModalAndContinue() {
      this.solo.eventModal = null;
      this.advanceToNextFloor();
    },

    advanceToNextFloor() {
      this.solo.floor++;
      this.solo.answered = false;
      this.solo.selectedOption = null;
      this.solo.numberInput = "";
      this.solo.hiddenOptions = [];
      this.solo.shieldActive = false;
      this.solo.shieldSaved = false;
      this.solo.showDetails = false;
    },

    saveStatsAndCheckAchievements() {
      const uid = this.user.telegram_id;
      const prevUnlocked = new Set(
        JSON.parse(localStorage.getItem(`unlocked_achs_${uid}`) || "[]"),
      );

      localStorage.setItem(`stats_${uid}`, JSON.stringify(this.stats));

      const nowUnlocked = this.unlockedAchievements;
      for (const ach of nowUnlocked) {
        if (!prevUnlocked.has(ach.id)) {
          prevUnlocked.add(ach.id);
          this.hasUnseenAchievement = true;
          this.hasUnseenFrame = true;
          this.toastAchievement = ach;
          if (!this.user.equipped_achievement) {
            this.equipAchievement(ach.id);
          }
          if (!this.user.equipped_frame) {
            const matchingFrame = this.avatarFramesList.find(
              (f) => f.achId === ach.id,
            );
            if (matchingFrame) this.equipFrame(matchingFrame.id);
          }
          setTimeout(() => {
            if (this.toastAchievement?.id === ach.id)
              this.toastAchievement = null;
          }, 4000);
        }
      }
      localStorage.setItem(
        `unlocked_achs_${uid}`,
        JSON.stringify([...prevUnlocked]),
      );
    },

    equipAchievement(achId) {
      this.user.equipped_achievement = achId;
      localStorage.setItem(`equipped_ach_${this.user.telegram_id}`, achId);
    },

    equipFrame(frameId) {
      this.user.equipped_frame = frameId;
      if (frameId) {
        localStorage.setItem(
          `equipped_frame_${this.user.telegram_id}`,
          frameId,
        );
      } else {
        localStorage.removeItem(`equipped_frame_${this.user.telegram_id}`);
      }
    },

    toggleEquipFrame(frameId) {
      if (this.user.equipped_frame === frameId) {
        this.equipFrame(null);
      } else {
        this.equipFrame(frameId);
      }
    },

    saveRecentOpponent(id, name) {
      if (!id || Number(id) === Number(this.user.telegram_id)) return;
      const uid = this.user.telegram_id;
      const list = this.recentOpponents.filter(
        (o) => Number(o.id) !== Number(id),
      );
      list.unshift({ id, name });
      this.recentOpponents = list.slice(0, 5);
      localStorage.setItem(
        `opponents_${uid}`,
        JSON.stringify(this.recentOpponents),
      );
    },

    openNickModal() {
      this.nickInput = this.user.display_name;
      this.showNickModal = true;
    },

    async saveNickname() {
      const clean = this.nickInput.trim();
      if (clean.length < 2) {
        alert("Имя должно содержать минимум 2 символа");
        return;
      }
      this.user.display_name = clean;
      this.showNickModal = false;
      await supabaseClient
        .from("users")
        .update({ display_name: clean })
        .eq("telegram_id", this.user.telegram_id);
    },

    async initTelegramAndUser() {
      const tg = window.Telegram?.WebApp;
      let tgUser = null;

      if (tg) {
        tg.ready();
        tg.expand();
        if (tg.requestFullscreen) {
          try {
            tg.requestFullscreen();
          } catch (e) {
            console.warn("Fullscreen не поддерживается в этой версии:", e);
          }
        }
        if (tg.setHeaderColor) {
          tg.setHeaderColor("#f3ece1");
        }
        if (tg.setBackgroundColor) {
          tg.setBackgroundColor("#f3ece1");
        }
        if (tg.disableVerticalSwipes) {
          tg.disableVerticalSwipes();
        }
        tgUser = tg.initDataUnsafe?.user;
        if (tgUser?.photo_url) {
          this.tgAvatarUrl = tgUser.photo_url;
        }
      }

      let guestId = sessionStorage.getItem("guest_tg_id");
      if (!guestId) {
        guestId = Math.floor(100000 + Math.random() * 899999);
        sessionStorage.setItem("guest_tg_id", guestId);
      }

      const userId = tgUser?.id || Number(guestId);
      const defaultName =
        tgUser?.first_name || `Ронин #${String(userId).slice(-3)}`;
      const username = tgUser?.username || `ronin_${userId}`;

      const { data: existingUser } = await supabaseClient
        .from("users")
        .select("*")
        .eq("telegram_id", userId)
        .single();

      if (existingUser) {
        this.user = { ...this.user, ...existingUser };
      } else {
        const newUser = {
          telegram_id: userId,
          username: username,
          display_name: defaultName,
          level: 1,
          xp: 0,
          rating: 1000,
        };
        const { data: created } = await supabaseClient
          .from("users")
          .insert([newUser])
          .select()
          .single();
        if (created) this.user = { ...this.user, ...created };
      }
    },

    // ================= ТЕМЫ И ПОДТЕМЫ =================
    getBuildingProgressText(catId) {
      const seen = JSON.parse(
        localStorage.getItem(
          `seen_questions_${this.user.telegram_id}_${catId}`,
        ) || "[]",
      );
      return `Изучено: ${seen.length}`;
    },

    handleTgBack() {
      if (this.screen === "solo" || this.screen === "solo_result") {
        this.screen = "building_detail";
      } else if (this.screen === "building_detail") {
        this.screen = "hub";
      }
    },

    isBuildingUnlocked(building) {
      return this.user.level >= (building.unlockLevel || 1);
    },

    getBuildingProgressPercent(catId) {
      const seen = JSON.parse(
        localStorage.getItem(
          `seen_questions_${this.user.telegram_id}_${catId}`,
        ) || "[]",
      );
      const subCount = (SUBTOPICS_BY_CATEGORY[catId] || []).length || 7;
      const targetPool = subCount * 100;
      return Math.min(100, Math.round((seen.length / targetPool) * 100));
    },

    onInputFocus(e) {
      this.isInputFocused = true;
      const target = e.target;
      setTimeout(() => {
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
    },

    onInputBlur() {
      setTimeout(() => {
        this.isInputFocused = false;
      }, 150);
    },

    hasTopicNotification(building) {
      if (!this.isBuildingUnlocked(building)) return false;
      if (!this.seenUnlockedTopics.includes(building.id)) return true;

      const seenIds = JSON.parse(
        localStorage.getItem(
          `seen_questions_${this.user.telegram_id}_${building.id}`,
        ) || "[]",
      );
      const subNames = SUBTOPICS_BY_CATEGORY[building.id] || [];
      return subNames.some((name, idx) => {
        const reqSeen = SUBTOPIC_UNLOCK_THRESHOLDS[idx] ?? 0;
        if (reqSeen === 0 || seenIds.length < reqSeen) return false;
        const key = `${building.id}::${name}`;
        return !this.seenUnlockedSubtopics.includes(key);
      });
    },

    isSubtopicNew(catId, sub) {
      if (sub.locked || sub.reqSeen === 0) return false;
      return !this.seenUnlockedSubtopics.includes(`${catId}::${sub.name}`);
    },

    markTopicSeen(catId) {
      if (!this.seenUnlockedTopics.includes(catId)) {
        this.seenUnlockedTopics.push(catId);
        localStorage.setItem(
          `seen_topics_${this.user.telegram_id}`,
          JSON.stringify(this.seenUnlockedTopics),
        );
      }
    },

    markSubtopicSeen(catId, subName) {
      const key = `${catId}::${subName}`;
      if (!this.seenUnlockedSubtopics.includes(key)) {
        this.seenUnlockedSubtopics.push(key);
        localStorage.setItem(
          `seen_subtopics_${this.user.telegram_id}`,
          JSON.stringify(this.seenUnlockedSubtopics),
        );
      }
    },

    async openBuildingScreen(building) {
      if (!this.isBuildingUnlocked(building)) {
        alert(
          `Тема «${building.name}» откроется на ${building.unlockLevel}-м уровне!`,
        );
        return;
      }

      this.markTopicSeen(building.id);
      this.activeBuilding = building;
      const subNames = SUBTOPICS_BY_CATEGORY[building.id] || ["Общий курс"];
      const seenIds = JSON.parse(
        localStorage.getItem(
          `seen_questions_${this.user.telegram_id}_${building.id}`,
        ) || "[]",
      );

      const { data } = await supabaseClient
        .from("questions")
        .select("id, subtopic")
        .eq("category", building.id);

      const allQ = data || [];
      const totalSeenInTopic = seenIds.length;

      this.activeBuildingSubtopics = subNames.map((name, idx) => {
        const matching = allQ.filter((q) => q.subtopic === name);
        const done = matching.filter((q) => seenIds.includes(q.id)).length;
        const total = matching.length || 100;
        const maxFloors = Math.max(1, Math.ceil(total / 10));
        const reqSeen = SUBTOPIC_UNLOCK_THRESHOLDS[idx] ?? 0;
        const locked = totalSeenInTopic < reqSeen;
        const currentFloor = Math.min(maxFloors, Math.floor(done / 10) + 1);

        return {
          name,
          done,
          total,
          maxFloors,
          reqSeen,
          locked,
          currentFloor,
        };
      });

      this.screen = "building_detail";
    },

    async startSoloSubtopic(subObj) {
      if (subObj.locked) {
        alert(
          `Подтема откроется после изучения ${subObj.reqSeen} вопросов в теме «${this.activeBuilding.name}»!`,
        );
        return;
      }

      this.markSubtopicSeen(this.activeBuilding.id, subObj.name);
      const building = this.activeBuilding;
      let { data, error } = await supabaseClient
        .from("questions")
        .select("*")
        .eq("category", building.id)
        .eq("subtopic", subObj.name);

      if (!data || data.length < 10) {
        const fallback = await supabaseClient
          .from("questions")
          .select("*")
          .eq("category", building.id);
        data = fallback.data || [];
      }

      if (error || !data || data.length === 0) {
        alert("Вопросы для этой подтемы скоро появятся!");
        return;
      }

      const storageKey = `seen_questions_${this.user.telegram_id}_${building.id}`;
      const seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
      let available = data.filter((q) => !seenIds.includes(q.id));

      if (available.length < 10) {
        available = data;
      }

      const shuffle = (arr) => [...arr].sort(() => 0.5 - Math.random());

      // Повышенная доля простых вопросов: 5 лёгких, 3 средних, 2 сложных
      const lvl1 = shuffle(available.filter((q) => q.difficulty === 1));
      const lvl2 = shuffle(available.filter((q) => q.difficulty === 2));
      const lvl3 = shuffle(available.filter((q) => q.difficulty >= 3));

      let selected = [
        ...lvl1.slice(0, 5),
        ...lvl2.slice(0, 3),
        ...lvl3.slice(0, 2),
      ];

      if (selected.length < 10) {
        const pickedIds = new Set(selected.map((q) => q.id));
        const rest = shuffle(available.filter((q) => !pickedIds.has(q.id)));
        selected = [...selected, ...rest].slice(0, 10);
      }

      selected.sort((a, b) => (a.difficulty || 1) - (b.difficulty || 1));

      const selectedIds = new Set(selected.map((q) => q.id));
      const reservePool = shuffle(data.filter((q) => !selectedIds.has(q.id)));
      const shuffledSelected = selected.map((q) => this.shuffleQuestionOptions(q));

      this.solo = {
        subtopicName: subObj.name,
        questions: shuffledSelected,
        reservePool,
        floor: 1,
        hearts: 3,
        streak: 0,
        answered: false,
        selectedOption: null,
        numberInput: "",
        isCorrect: false,
        completedFloors: 0,
        earnedXp: 0,
        hiddenOptions: [],
        shieldActive: false,
        shieldSaved: false,
        questionBonusXp: 0,
        questionRewardScroll: false,
        eventModal: null,
        perfectRewardText: "",
        showDetails: false,
      };
      this.screen = "solo";
    },

    async submitChoiceAnswer(option) {
      this.solo.answered = true;
      this.solo.selectedOption = option;
      const correct = option === this.currentQuestion.correct_answer;
      await this.handleAnswerOutcome(correct);
    },

    async submitNumberAnswer() {
      this.solo.answered = true;
      const userNum = String(this.solo.numberInput).trim();
      const correct =
        userNum === String(this.currentQuestion.correct_answer).trim();
      await this.handleAnswerOutcome(correct);
    },

    async handleAnswerOutcome(isCorrect) {
      this.solo.isCorrect = isCorrect;
      const storageKey = `seen_questions_${this.user.telegram_id}_${this.activeBuilding.id}`;
      const seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (!seenIds.includes(this.currentQuestion.id)) {
        seenIds.push(this.currentQuestion.id);
        localStorage.setItem(storageKey, JSON.stringify(seenIds));
      }

      if (isCorrect) {
        this.solo.streak++;
        this.solo.completedFloors++;
        const baseXp = this.isGuardianFloor ? 20 : 10;
        const mult = this.soloMultiplier;
        const gained = Math.round(baseXp * mult) + (this.solo.questionBonusXp || 0);
        this.solo.earnedXp += gained;
        this.stats.soloCorrectTotal++;

        if (this.solo.questionRewardScroll && Math.random() < 0.5) {
          this.grantRandomScroll();
        }
        this.solo.questionBonusXp = 0;
        this.solo.questionRewardScroll = false;

        await this.awardXp(gained);
      } else {
        this.solo.streak = 0;
        this.solo.questionBonusXp = 0;
        this.solo.questionRewardScroll = false;
        if (this.solo.shieldActive) {
          this.solo.shieldSaved = true;
        } else {
          this.solo.hearts--;
        }
      }

      this.saveStatsAndCheckAchievements();
    },

    getOptionClass(opt) {
      if (!this.solo.answered) return "";
      if (opt === this.currentQuestion.correct_answer) return "correct";
      if (opt === this.solo.selectedOption) return "wrong";
      return "";
    },

    async nextSoloStep() {
      if (
        this.solo.hearts === 0 ||
        this.solo.floor >= this.solo.questions.length
      ) {
        if (this.solo.hearts > 0) {
          this.solo.earnedXp += 40;
          this.stats.towersCompleted++;
          if (this.solo.hearts === 3) {
            const gained = this.grantRandomScroll();
            this.solo.perfectRewardText = `Идеальный этаж (3 ❤️)! Получен: ${gained.name}`;
          }
          await this.awardXp(40);
          this.saveStatsAndCheckAchievements();
        }
        await this.openBuildingScreen(this.activeBuilding);
        this.screen = "solo_result";
      } else if (this.solo.floor === 3) {
        this.solo.eventModal = { type: "fork" };
      } else if (this.solo.floor === 7) {
        const outcomes = ["tea", "scroll", "ambush"].sort(
          () => 0.5 - Math.random(),
        );
        this.solo.eventModal = {
          type: "doors",
          outcomes,
          picked: null,
          resultIcon: "",
          resultTitle: "",
          resultText: "",
        };
      } else {
        this.advanceToNextFloor();
      }
    },

    async awardXp(amount, ratingDelta = 0) {
      const oldLevel = this.user.level;
      let newXp = this.user.xp + amount;
      let newLevel = this.user.level;
      let newRating = Math.max(0, this.user.rating + ratingDelta);

      while (newXp >= Math.round(100 * Math.pow(newLevel, 1.5))) {
        newXp -= Math.round(100 * Math.pow(newLevel, 1.5));
        newLevel++;
      }

      this.user.xp = newXp;
      this.user.level = newLevel;
      this.user.rating = newRating;

      if (newLevel > oldLevel) {
        const newlyOpened = this.buildings.filter(
          (b) =>
            (b.unlockLevel || 1) > oldLevel &&
            (b.unlockLevel || 1) <= newLevel,
        );
        if (newlyOpened.length > 0) {
          this.unlockModalData = {
            level: newLevel,
            topics: newlyOpened,
          };
        }
      }

      await supabaseClient
        .from("users")
        .update({ xp: newXp, level: newLevel, rating: newRating })
        .eq("telegram_id", this.user.telegram_id);

      this.saveStatsAndCheckAchievements();
    },

    // ================= PvP ДУЭЛИ И ИНВАЙТ-ССЫЛКИ В ТГ =================
    getInviteDeepLink() {
      const code = this.pvp.match?.room_code;
      return `https://t.me/${BOT_USERNAME}?startapp=join_${code}`;
    },

    inviteTelegramFriend() {
      const code = this.pvp.match?.room_code;
      if (!code) return;
      const inviteLink = this.getInviteDeepLink();
      const text = encodeURIComponent(
        `⚔️ Вызываю тебя на дуэль в RoninQuiz! Код комнаты: ${code}`,
      );
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${text}`;

      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(shareUrl);
      } else {
        window.open(shareUrl, "_blank");
      }
    },

    copyInviteLink() {
      const inviteLink = this.getInviteDeepLink();
      navigator.clipboard?.writeText(inviteLink);
      alert(`Ссылка-приглашение скопирована:\n${inviteLink}`);
    },

    async createPvpRoom() {
      const categories =
        this.pvp.mode === "random"
          ? [...ALL_CATEGORY_IDS]
          : this.pvp.selectedCategories;

      if (categories.length === 0) {
        alert("Выберите хотя бы одну тему!");
        return;
      }

      this.pvp.sessionUsedQuestionIds = [];
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const initialBoard = [1, 2, 3, 4, 5, 6, 7].map((id) => ({
        id,
        owner: 0,
      }));

      const { data: match, error } = await supabaseClient
        .from("matches")
        .insert([
          {
            room_code: code,
            status: "waiting",
            allowed_categories: categories,
            lite_mode: Boolean(this.pvp.liteMode),
            player1_id: this.user.telegram_id,
            attacker_id: this.user.telegram_id,
            is_total_war: false,
            board_state: initialBoard,
            current_round: {
              phase: "select",
              turn_step: "attacker_pick",
              p1_choice: null,
              p2_choice: null,
              used_question_ids: [],
            },
          },
        ])
        .select()
        .single();

      if (error) {
        alert("Ошибка создания комнаты: " + error.message);
        return;
      }

      this.pvp.match = match;
      this.pvp.p1Name = this.user.display_name;
      this.pvp.p1Level = this.user.level;
      this.pvp.p1Rating = this.user.rating;
      this.pvp.waitingRoom = true;
      this.subscribeToMatch(match.id);
    },

    async cancelPvpRoom() {
      if (this.pvp.channel) supabaseClient.removeChannel(this.pvp.channel);
      this.pvp.waitingRoom = false;
      this.pvp.match = null;
    },

    async joinPvpRoom() {
      const code = this.pvp.joinCodeInput.trim();
      if (code.length !== 4) {
        alert("Введите 4-значный код комнаты");
        return;
      }

      const { data: match, error } = await supabaseClient
        .from("matches")
        .select("*")
        .eq("room_code", code)
        .eq("status", "waiting")
        .single();

      if (error || !match) {
        alert("Комната не найдена или игра уже началась.");
        return;
      }

      if (Number(match.player1_id) === Number(this.user.telegram_id)) {
        alert(
          "Нельзя зайти в свою же комнату с того же аккаунта! Откройте вкладку Инкогнито или отправьте ссылку другу.",
        );
        return;
      }

      this.pvp.sessionUsedQuestionIds = [];
      this.pvp.liteMode = Boolean(match.lite_mode);

      const { data: p1Data } = await supabaseClient
        .from("users")
        .select("display_name, level, rating")
        .eq("telegram_id", match.player1_id)
        .single();
      if (p1Data) {
        this.pvp.p1Name = p1Data.display_name;
        this.pvp.p1Level = p1Data.level;
        this.pvp.p1Rating = p1Data.rating;
        this.saveRecentOpponent(match.player1_id, p1Data.display_name);
      }
      this.pvp.p2Name = this.user.display_name;
      this.pvp.p2Level = this.user.level;
      this.pvp.p2Rating = this.user.rating;

      const existingUsedIds = match.current_round?.used_question_ids || [];

      const { data: updatedMatch } = await supabaseClient
        .from("matches")
        .update({
          player2_id: this.user.telegram_id,
          status: "active",
          current_round: {
            phase: "select",
            turn_step: "attacker_pick",
            p1_choice: null,
            p2_choice: null,
            used_question_ids: existingUsedIds,
          },
        })
        .eq("id", match.id)
        .select()
        .single();

      this.pvp.match = updatedMatch;
      this.subscribeToMatch(updatedMatch.id);
      this.enterBattleScreen();
    },

    subscribeToMatch(matchId) {
      if (this.pvp.channel) supabaseClient.removeChannel(this.pvp.channel);

      this.pvp.channel = supabaseClient
        .channel(`match_${matchId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "matches",
            filter: `id=eq.${matchId}`,
          },
          async (payload) => {
            const newMatch = payload.new;
            this.pvp.match = newMatch;

            if (this.screen === "pvp_lobby" && newMatch.status === "active") {
              const { data: p2Data } = await supabaseClient
                .from("users")
                .select("display_name, level, rating")
                .eq("telegram_id", newMatch.player2_id)
                .single();
              if (p2Data) {
                this.pvp.p2Name = p2Data.display_name;
                this.pvp.p2Level = p2Data.level;
                this.pvp.p2Rating = p2Data.rating;
                this.saveRecentOpponent(
                  newMatch.player2_id,
                  p2Data.display_name,
                );
              }
              this.enterBattleScreen();
              return;
            }

            await this.handleMatchStateUpdate(newMatch);
          },
        )
        .subscribe();
    },

    enterBattleScreen() {
      this.pvp.finishHandled = false;
      this.pvp.drawOfferedByMe = false;
      this.screen = "pvp_battle";
      this.startSelectPhase();
    },

    clearAllTimers() {
      clearInterval(this.pvp.timerInterval);
      clearTimeout(this.pvp.safetyTimeout);
    },

    startSelectPhase() {
      this.clearAllTimers();
      this.pvp.phase = "select";
      this.pvp.isProcessingRound = false;
      this.pvp.myChoice = null;
      this.pvp.highlightedTarget = null;
      this.pvp.enemyCapturingCell = null;
      this.pvp.bannerAlertClass = "";
      this.pvp.myAnswer = null;
      this.pvp.isSpectator = false;
      this.pvp.spectatorSeenAnswer = null;
      this.pvp.myNumberInput = "";
      this.pvp.duelRevealData = null;
      this.pvp.castleHitAnim = false;
      this.pvp.timer = 20;

      if (!this.isMyTurnToPick) {
        this.pvp.myChoice = "waiting_attacker";
      }

      this.pvp.timerInterval = setInterval(() => {
        if (this.pvp.timer > 1) {
          this.pvp.timer--;
        } else {
          clearInterval(this.pvp.timerInterval);
          if (
            this.isMyTurnToPick &&
            (!this.pvp.myChoice || this.pvp.myChoice === "waiting_attacker") &&
            this.availableTargets.length > 0
          ) {
            const randomTarget =
              this.availableTargets[
                Math.floor(Math.random() * this.availableTargets.length)
              ];
            this.selectTarget(randomTarget);
          }
        }
      }, 1000);
    },

    getCellOwner(cellId) {
      const cell = this.pvp.match?.board_state?.find((c) => c.id === cellId);
      return cell ? cell.owner : 0;
    },

    getCellClass(cellId) {
      const owner = this.getCellOwner(cellId);
      return {
        "owner-self": owner === this.myPlayerNum,
        "owner-enemy": owner === this.enemyPlayerNum,
        available:
          this.isMyTurnToPick &&
          !this.pvp.myChoice &&
          this.availableTargets.includes(cellId),
        selected: this.pvp.myChoice === cellId,
        "under-attack": this.pvp.highlightedTarget === cellId,
        "enemy-capturing": this.pvp.enemyCapturingCell === cellId,
      };
    },

    async selectTarget(target) {
      if (this.pvp.phase !== "select" || !this.isMyTurnToPick) return;
      if (this.pvp.myChoice && this.pvp.myChoice !== "waiting_attacker") return;
      if (!this.availableTargets.includes(target)) return;

      this.pvp.myChoice = target;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");

      const { data: latest } = await supabaseClient
        .from("matches")
        .select("current_round")
        .eq("id", this.pvp.match.id)
        .single();

      const round = {
        ...(latest?.current_round || {
          phase: "select",
          turn_step: "attacker_pick",
        }),
      };
      if (this.myPlayerNum === 1) round.p1_choice = target;
      else round.p2_choice = target;

      await supabaseClient
        .from("matches")
        .update({ current_round: round })
        .eq("id", this.pvp.match.id);
    },

    async offerDraw() {
      if (!this.pvp.match || this.pvp.drawOfferedByMe) return;
      this.pvp.drawOfferedByMe = true;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");

      const round = {
        ...(this.pvp.match.current_round || {}),
        draw_offer_by: this.user.telegram_id,
      };
      this.pvp.match = { ...this.pvp.match, current_round: round };

      await supabaseClient
        .from("matches")
        .update({ current_round: round })
        .eq("id", this.pvp.match.id);
    },

    async respondToDraw(accepted) {
      if (!this.pvp.match) return;
      const round = { ...(this.pvp.match.current_round || {}) };
      delete round.draw_offer_by;

      if (accepted) {
        const finishedMatch = {
          ...this.pvp.match,
          status: "finished",
          winner_id: null,
          current_round: {
            ...round,
            phase: "finished",
            finish_reason: "draw",
          },
        };
        this.pvp.match = finishedMatch;
        await this.handleMatchStateUpdate(finishedMatch);

        await supabaseClient
          .from("matches")
          .update({
            status: "finished",
            winner_id: null,
            current_round: finishedMatch.current_round,
          })
          .eq("id", finishedMatch.id);
      } else {
        this.pvp.match = { ...this.pvp.match, current_round: round };
        await supabaseClient
          .from("matches")
          .update({ current_round: round })
          .eq("id", this.pvp.match.id);
      }
    },

    async surrenderMatch() {
      if (!this.pvp.match) return;
      this.clearAllTimers();
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");

      const enemyId =
        this.myPlayerNum === 1
          ? this.pvp.match.player2_id
          : this.pvp.match.player1_id;

      const finishedMatch = {
        ...this.pvp.match,
        status: "finished",
        winner_id: enemyId,
        current_round: {
          phase: "finished",
          finish_reason: "surrender",
          surrendered_by: this.user.telegram_id,
        },
      };

      this.pvp.match = finishedMatch;
      await this.handleMatchStateUpdate(finishedMatch);

      await supabaseClient
        .from("matches")
        .update({
          status: "finished",
          winner_id: enemyId,
          current_round: finishedMatch.current_round,
        })
        .eq("id", finishedMatch.id);
    },

    recordUsedQuestionId(qId) {
      if (!qId) return;
      if (!this.pvp.sessionUsedQuestionIds.includes(qId)) {
        this.pvp.sessionUsedQuestionIds.push(qId);
      }
    },

    async handleMatchStateUpdate(match) {
      if (match.status === "finished") {
        this.clearAllTimers();
        const round = match.current_round || {};
        this.pvp.isDraw =
          round.finish_reason === "draw" || match.winner_id === null;
        this.pvp.iWon =
          !this.pvp.isDraw &&
          Number(match.winner_id) === Number(this.user.telegram_id);

        if (this.pvp.isDraw) {
          this.pvp.finishReasonText =
            "Оба полководца согласились на перемирие.";
        } else if (round.finish_reason === "surrender") {
          this.pvp.finishReasonText = this.pvp.iWon
            ? "Соперник признал поражение и сдал крепость!"
            : "Вы сдались в этой битве.";
        } else {
          this.pvp.finishReasonText = this.pvp.iWon
            ? "Вражеский замок полностью разрушен!"
            : "Ваша крепость пала под натиском врага.";
        }

        this.screen = "pvp_result";

        if (!this.pvp.finishHandled) {
          this.pvp.finishHandled = true;
          if (this.pvp.iWon) this.stats.pvpWins++;
          if (this.pvp.isDraw) {
            await this.awardXp(25, 0);
          } else {
            await this.awardXp(
              this.pvp.iWon ? 50 : 15,
              this.pvp.iWon ? 25 : -15,
            );
          }
        }
        return;
      }

      const myCellsCount = (match.board_state || []).filter(
        (c) => c.owner === this.myPlayerNum,
      ).length;
      if (myCellsCount > this.stats.maxCellsCaptured) {
        this.stats.maxCellsCaptured = myCellsCount;
        this.saveStatsAndCheckAchievements();
      }

      const round = match.current_round || {};
      if (round.q_shared?.id) {
        this.recordUsedQuestionId(round.q_shared.id);
      }

      if (round.phase === "select" && this.pvp.phase === "select") {
        if (this.isMyTurnToPick && this.pvp.myChoice === "waiting_attacker") {
          this.startSelectPhase();
        }
      }

      if (
        round.phase === "select" &&
        this.myPlayerNum === 1 &&
        !this.pvp.isProcessingRound
      ) {
        const attackerIsP1 =
          Number(match.attacker_id) === Number(match.player1_id);
        const attackerChoice = attackerIsP1 ? round.p1_choice : round.p2_choice;

        if (attackerChoice) {
          this.pvp.isProcessingRound = true;
          await this.prepareQuestionRound(
            match,
            round,
            attackerIsP1,
            attackerChoice,
          );
        }
      }

      if (round.phase === "announce" && this.pvp.phase !== "announce") {
        this.clearAllTimers();
        this.pvp.isProcessingRound = false;
        this.pvp.phase = "announce";
        this.pvp.timer = 2;

        this.setupAnnounceVisuals(match, round);

        this.pvp.timerInterval = setInterval(() => {
          if (this.pvp.timer > 1) {
            this.pvp.timer--;
          } else {
            clearInterval(this.pvp.timerInterval);
          }
        }, 1000);

        if (this.myPlayerNum === 1) {
          setTimeout(async () => {
            await supabaseClient
              .from("matches")
              .update({
                current_round: { ...round, phase: "question" },
              })
              .eq("id", match.id);
          }, 1800);
        }
      }

      if (round.phase === "question" && this.pvp.phase !== "question") {
        this.clearAllTimers();
        this.pvp.isProcessingRound = false;
        this.pvp.phase = "question";
        this.pvp.myAnswer = null;
        this.pvp.spectatorSeenAnswer = null;
        this.pvp.myNumberInput = "";
        this.pvp.duelRevealData = null;
        this.pvp.questionStartTime = Date.now();
        this.pvp.timer = 20;

        const attackerIsMe = this.isMyTurnToAttack;
        const provName = round.target_cell
          ? this.getProvinceName(round.target_cell)
          : "";

        if (round.conflict_type === "solo_neutral") {
          this.pvp.isSpectator = !attackerIsMe;
          this.pvp.enemyCapturingCell = !attackerIsMe
            ? round.target_cell
            : null;
          this.pvp.highlightedTarget = attackerIsMe ? round.target_cell : null;
          this.pvp.bannerAlertClass = attackerIsMe ? "alert-attack" : "";
          this.pvp.currentDuelTitle = attackerIsMe
            ? `🧭 Захват провинции ${provName}`
            : `🟣 Враг захватывает ${provName}`;
          this.pvp.activeQuestion = round.q_shared;
        } else if (round.conflict_type === "castle") {
          this.pvp.isSpectator = false;
          this.pvp.enemyCapturingCell = null;
          this.pvp.bannerAlertClass = attackerIsMe
            ? "alert-attack"
            : "alert-defense";
          this.pvp.currentDuelTitle = attackerIsMe
            ? "🔥 ШТУРМ ЗАМКА СОПЕРНИКА!"
            : "🚨 ЗАЩИТА ЗАМКА! Спасите крепость!";
          this.pvp.activeQuestion = round.q_shared;
        } else {
          this.pvp.isSpectator = false;
          this.pvp.enemyCapturingCell = null;
          this.pvp.bannerAlertClass = attackerIsMe
            ? "alert-attack"
            : "alert-defense";
          this.pvp.currentDuelTitle = attackerIsMe
            ? `⚔️ АТАКА НА ${provName.toUpperCase()}`
            : `🛡️ ЗАЩИТА ${provName.toUpperCase()}`;
          this.pvp.activeQuestion = round.q_shared;
        }

        if (this.pvp.isSpectator) {
          this.pvp.myAnswer = "__SPECTATOR__";
        }

        this.pvp.timerInterval = setInterval(() => {
          if (this.pvp.timer > 1) {
            this.pvp.timer--;
          } else {
            clearInterval(this.pvp.timerInterval);
            if (this.pvp.myAnswer === null && !this.pvp.isSpectator) {
              this.forceTimeoutAnswer();
            }
          }
        }, 1000);

        if (this.myPlayerNum === 1) {
          this.pvp.safetyTimeout = setTimeout(async () => {
            if (this.pvp.phase === "question" && !this.pvp.isProcessingRound) {
              const { data: fresh } = await supabaseClient
                .from("matches")
                .select("*")
                .eq("id", match.id)
                .single();
              const r = fresh?.current_round || {};
              if (r.phase === "question") {
                if (r.p1_answer === undefined) {
                  r.p1_answer = "__TIMEOUT__";
                  r.p1_time = 20000;
                }
                if (r.p2_answer === undefined) {
                  r.p2_answer = "__TIMEOUT__";
                  r.p2_time = 20000;
                }
                this.pvp.isProcessingRound = true;
                await this.prepareRevealPhase(fresh, r);
              }
            }
          }, 20500);
        }
      }

      if (round.phase === "question" && this.pvp.isSpectator) {
        const attackerAnswer =
          this.myPlayerNum === 1 ? round.p2_answer : round.p1_answer;
        if (attackerAnswer !== undefined) {
          this.pvp.spectatorSeenAnswer = attackerAnswer;
        }
      }

      if (
        round.phase === "question" &&
        this.myPlayerNum === 1 &&
        !this.pvp.isProcessingRound
      ) {
        const readyToReveal =
          round.conflict_type === "solo_neutral"
            ? Number(match.attacker_id) === Number(match.player1_id)
              ? round.p1_answer !== undefined
              : round.p2_answer !== undefined
            : round.p1_answer !== undefined && round.p2_answer !== undefined;

        if (readyToReveal) {
          this.pvp.isProcessingRound = true;
          clearInterval(this.pvp.timerInterval);
          clearTimeout(this.pvp.safetyTimeout);
          await this.prepareRevealPhase(match, round);
        }
      }

      if (round.phase === "reveal" && this.pvp.phase !== "reveal") {
        this.clearAllTimers();
        this.pvp.isProcessingRound = false;
        this.pvp.phase = "reveal";
        this.pvp.revealStatusText = round.reveal_text || "Итоги ответа";

        if (round.duel_reveal) {
          const dr = round.duel_reveal;
          const amP1 = this.myPlayerNum === 1;
          this.pvp.duelRevealData = {
            trueAnswer: dr.trueAnswer,
            myVal: amP1 ? dr.p1Val : dr.p2Val,
            myTime: amP1 ? dr.p1Time : dr.p2Time,
            myOk: amP1 ? dr.p1Ok : dr.p2Ok,
            enemyVal: amP1 ? dr.p2Val : dr.p1Val,
            enemyTime: amP1 ? dr.p2Time : dr.p1Time,
            enemyOk: amP1 ? dr.p2Ok : dr.p1Ok,
            winnerNum: dr.winnerNum,
            outcomeLabel: dr.outcomeLabel,
          };
        } else {
          this.pvp.duelRevealData = null;
        }

        if (this.myPlayerNum === 1) {
          const delay = round.conflict_type === "solo_neutral" ? 3600 : 5600;
          setTimeout(async () => {
            await this.resolveRoundOutcome(match, round);
          }, delay);
        }
      }

      if (round.phase === "round_result" && this.pvp.phase !== "round_result") {
        this.clearAllTimers();
        this.pvp.isProcessingRound = false;
        this.pvp.phase = "round_result";
        this.pvp.highlightedTarget = null;
        this.pvp.enemyCapturingCell = null;
        this.pvp.bannerAlertClass = "";
        this.pvp.roundSummaryText = round.summary;
        this.pvp.castleHitAnim = Boolean(round.castle_hit);

        if (round.castle_hit) {
          window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(
            "warning",
          );
        }

        if (this.myPlayerNum === 1) {
          setTimeout(async () => {
            const nextAttacker =
              Number(match.attacker_id) === Number(match.player1_id)
                ? match.player2_id
                : match.player1_id;
            const cleanRound = {
              phase: "select",
              turn_step: "attacker_pick",
              p1_choice: null,
              p2_choice: null,
              used_question_ids: round.used_question_ids || [],
            };
            if (round.draw_offer_by)
              cleanRound.draw_offer_by = round.draw_offer_by;

            await supabaseClient
              .from("matches")
              .update({
                attacker_id: nextAttacker,
                current_round: cleanRound,
              })
              .eq("id", match.id);
          }, 2200);
        }
      }

      if (round.phase === "select" && this.pvp.phase === "round_result") {
        this.startSelectPhase();
      }
    },

    setupAnnounceVisuals(match, round) {
      const attackerIsMe = this.isMyTurnToAttack;
      const provName = round.target_cell
        ? this.getProvinceName(round.target_cell)
        : "";

      if (round.conflict_type === "solo_neutral") {
        this.pvp.enemyCapturingCell = !attackerIsMe ? round.target_cell : null;
        this.pvp.highlightedTarget = attackerIsMe ? round.target_cell : null;
        this.pvp.bannerAlertClass = attackerIsMe ? "alert-attack" : "";
        this.pvp.announceTitle = attackerIsMe
          ? `🧭 Захват провинции ${provName}`
          : `🟣 Враг захватывает ${provName}`;
        this.pvp.announceSubtitle = attackerIsMe
          ? "Ответьте верно, чтобы присоединить её"
          : "Клетка мигает фиолетовым — ждём ход соперника";
      } else if (round.conflict_type === "castle") {
        this.pvp.enemyCapturingCell = null;
        this.pvp.highlightedTarget = round.target_castle;
        this.pvp.bannerAlertClass = attackerIsMe
          ? "alert-attack"
          : "alert-defense";
        this.pvp.announceTitle = attackerIsMe
          ? "🔥 ВЫ ШТУРМУЕТЕ ЗАМОК СОПЕРНИКА!"
          : "🚨 ТРЕВОГА! СОПЕРНИК НАПАЛ НА ВАШ ЗАМОК!";
        this.pvp.announceSubtitle =
          "Победит тот, кто ответит точнее (а при равенстве — быстрее)!";
      } else {
        this.pvp.enemyCapturingCell = null;
        this.pvp.highlightedTarget = round.target_cell;
        this.pvp.bannerAlertClass = attackerIsMe
          ? "alert-attack"
          : "alert-defense";
        this.pvp.announceTitle = attackerIsMe
          ? `⚔️ ВЫ НАПАЛИ НА ПРОВИНЦИЮ ${provName}!`
          : `🛡️ ЗАЩИТА! СОПЕРНИК АТАКУЕТ ${provName}!`;
        this.pvp.announceSubtitle =
          "Если защитник ответит верно — территория остаётся за ним!";
      }
    },

    async getUniqueQuestion(categories, type = "choice", usedIds = []) {
      const liteMode = Boolean(this.pvp.liteMode || this.pvp.match?.lite_mode);
      const combinedUsed = new Set([
        ...(usedIds || []),
        ...this.pvp.sessionUsedQuestionIds,
      ]);

      let query = supabaseClient
        .from("questions")
        .select("*")
        .in("category", categories)
        .eq("type", type);

      if (liteMode && type === "choice") {
        query = query.eq("difficulty", 1);
      }

      let { data } = await query;

      if (liteMode && type === "choice" && (!data || data.length === 0)) {
        const fallbackEasy = await supabaseClient
          .from("questions")
          .select("*")
          .eq("type", type)
          .eq("difficulty", 1);
        data = fallbackEasy.data || [];
      }

      if (!data || data.length === 0) {
        const anyFallback = await supabaseClient
          .from("questions")
          .select("*")
          .in("category", categories)
          .eq("type", type);
        data = anyFallback.data || [];
      }

      if (!data || data.length === 0) {
        return { question: null, resetUsed: false };
      }

      const unused = data.filter((q) => !combinedUsed.has(q.id));
      if (unused.length > 0) {
        const picked = unused[Math.floor(Math.random() * unused.length)];
        this.recordUsedQuestionId(picked.id);
        return { question: this.shuffleQuestionOptions(picked), resetUsed: false };
      }

      const picked = data[Math.floor(Math.random() * data.length)];
      this.pvp.sessionUsedQuestionIds = [picked.id];
      return { question: this.shuffleQuestionOptions(picked), resetUsed: true };
    },

    async prepareQuestionRound(match, round, attackerIsP1, attackerChoice) {
      const cats = match.allowed_categories;
      let usedIds = [
        ...new Set([
          ...(round.used_question_ids || []),
          ...this.pvp.sessionUsedQuestionIds,
        ]),
      ];

      const baseRound = {
        ...(round.draw_offer_by ? { draw_offer_by: round.draw_offer_by } : {}),
      };

      if (attackerChoice === "castle_1" || attackerChoice === "castle_2") {
        const { question: qShared, resetUsed } = await this.getUniqueQuestion(
          cats,
          "number",
          usedIds,
        );
        if (resetUsed) usedIds = [];
        if (qShared?.id && !usedIds.includes(qShared.id)) {
          usedIds.push(qShared.id);
        }

        await supabaseClient
          .from("matches")
          .update({
            current_round: {
              ...baseRound,
              used_question_ids: usedIds,
              phase: "announce",
              conflict_type: "castle",
              target_castle: attackerChoice,
              q_shared: qShared,
            },
          })
          .eq("id", match.id);
        return;
      }

      const targetCellObj = match.board_state.find(
        (c) => c.id === attackerChoice,
      );
      const defenderNum = attackerIsP1 ? 2 : 1;

      if (targetCellObj && targetCellObj.owner === defenderNum) {
        const { question: qShared, resetUsed } = await this.getUniqueQuestion(
          cats,
          "choice",
          usedIds,
        );
        if (resetUsed) usedIds = [];
        if (qShared?.id && !usedIds.includes(qShared.id)) {
          usedIds.push(qShared.id);
        }

        await supabaseClient
          .from("matches")
          .update({
            current_round: {
              ...baseRound,
              used_question_ids: usedIds,
              phase: "announce",
              conflict_type: "duel_attack",
              target_cell: attackerChoice,
              q_shared: qShared,
            },
          })
          .eq("id", match.id);
        return;
      }

      const { question: qShared, resetUsed } = await this.getUniqueQuestion(
        cats,
        "choice",
        usedIds,
      );
      if (resetUsed) usedIds = [];
      if (qShared?.id && !usedIds.includes(qShared.id)) {
        usedIds.push(qShared.id);
      }

      await supabaseClient
        .from("matches")
        .update({
          current_round: {
            ...baseRound,
            used_question_ids: usedIds,
            phase: "announce",
            conflict_type: "solo_neutral",
            target_cell: attackerChoice,
            q_shared: qShared,
          },
        })
        .eq("id", match.id);
    },

    async submitPvpChoice(option) {
      if (
        this.pvp.phase !== "question" ||
        this.pvp.myAnswer !== null ||
        this.pvp.isSpectator
      )
        return;
      const elapsed = Date.now() - this.pvp.questionStartTime;
      this.pvp.myAnswer = option;
      this.pvp.myAnswerTime = elapsed;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
      await this.sendPvpAnswerToDb(option, elapsed);
    },

    async submitPvpNumber() {
      if (
        this.pvp.phase !== "question" ||
        this.pvp.myAnswer !== null ||
        !this.pvp.myNumberInput
      )
        return;
      const elapsed = Date.now() - this.pvp.questionStartTime;
      const val = String(this.pvp.myNumberInput).trim();
      this.pvp.myAnswer = val;
      this.pvp.myAnswerTime = elapsed;
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
      await this.sendPvpAnswerToDb(val, elapsed);
    },

    async forceTimeoutAnswer() {
      if (this.pvp.myAnswer !== null) return;
      this.pvp.myAnswer = "__TIMEOUT__";
      this.pvp.myAnswerTime = 20000;
      await this.sendPvpAnswerToDb("__TIMEOUT__", 20000);
    },

    async sendPvpAnswerToDb(answer, timeMs) {
      const { data: latest } = await supabaseClient
        .from("matches")
        .select("current_round")
        .eq("id", this.pvp.match.id)
        .single();

      const round = { ...(latest?.current_round || {}) };
      if (this.myPlayerNum === 1) {
        round.p1_answer = answer;
        round.p1_time = timeMs;
      } else {
        round.p2_answer = answer;
        round.p2_time = timeMs;
      }

      await supabaseClient
        .from("matches")
        .update({ current_round: round })
        .eq("id", this.pvp.match.id);
    },

    getPvpOptionClass(opt) {
      const round = this.pvp.match?.current_round || {};

      if (this.pvp.phase === "reveal") {
        if (opt === this.pvp.activeQuestion.correct_answer) return "correct";
        if (this.pvp.isSpectator) {
          const attackerAns =
            this.myPlayerNum === 1 ? round.p2_answer : round.p1_answer;
          if (opt === attackerAns) return "wrong";
        } else if (opt === this.pvp.myAnswer) {
          return "wrong";
        }
        return "";
      }

      if (this.pvp.isSpectator) {
        if (!this.pvp.spectatorSeenAnswer) return "";
        if (opt === this.pvp.spectatorSeenAnswer) return "selected";
        return "";
      }

      if (this.pvp.myAnswer === null) return "";
      if (opt === this.pvp.activeQuestion.correct_answer) return "correct";
      if (opt === this.pvp.myAnswer) return "wrong";
      return "";
    },

    formatPlayerAnswerText(ans) {
      if (ans === undefined || ans === null) return "—";
      if (ans === "__TIMEOUT__") return "Время вышло";
      return String(ans);
    },

    formatPlayerTimeText(ans, timeMs) {
      if (!ans || ans === "__TIMEOUT__") return "—";
      return `${((timeMs || 0) / 1000).toFixed(2)}с`;
    },

    async prepareRevealPhase(match, round) {
      let revealText = "Ответ зафиксирован";
      let duelReveal = null;

      if (round.conflict_type === "castle") {
        const trueNum = Number(round.q_shared.correct_answer);
        const p1Has =
          round.p1_answer !== undefined && round.p1_answer !== "__TIMEOUT__";
        const p2Has =
          round.p2_answer !== undefined && round.p2_answer !== "__TIMEOUT__";
        const p1Diff = p1Has
          ? Math.abs(Number(round.p1_answer) - trueNum)
          : Infinity;
        const p2Diff = p2Has
          ? Math.abs(Number(round.p2_answer) - trueNum)
          : Infinity;

        let winnerNum = 0;
        if (p1Diff !== Infinity || p2Diff !== Infinity) {
          if (p1Diff < p2Diff) winnerNum = 1;
          else if (p2Diff < p1Diff) winnerNum = 2;
          else
            winnerNum =
              (round.p1_time || 20000) <= (round.p2_time || 20000) ? 1 : 2;
        }

        const winnerName =
          winnerNum === 1
            ? this.pvp.p1Name
            : winnerNum === 2
              ? this.pvp.p2Name
              : null;

        duelReveal = {
          trueAnswer: trueNum,
          p1Val: this.formatPlayerAnswerText(round.p1_answer),
          p2Val: this.formatPlayerAnswerText(round.p2_answer),
          p1Time: this.formatPlayerTimeText(round.p1_answer, round.p1_time),
          p2Time: this.formatPlayerTimeText(round.p2_answer, round.p2_time),
          p1Ok: p1Has && p1Diff === 0,
          p2Ok: p2Has && p2Diff === 0,
          winnerNum,
          outcomeLabel: winnerName
            ? `Точнее в осаде: ${winnerName}`
            : "Никто не дал ответа",
        };
        revealText = "Осада завершена!";
      } else if (round.conflict_type === "duel_attack") {
        const correct = String(round.q_shared.correct_answer);
        const attackerIsP1 =
          Number(match.attacker_id) === Number(match.player1_id);
        const defenderNum = attackerIsP1 ? 2 : 1;
        const attackerNum = attackerIsP1 ? 1 : 2;

        const p1Ok = String(round.p1_answer) === correct;
        const p2Ok = String(round.p2_answer) === correct;
        const defenderOk = defenderNum === 1 ? p1Ok : p2Ok;
        const attackerOk = attackerNum === 1 ? p1Ok : p2Ok;

        const defenderName =
          defenderNum === 1 ? this.pvp.p1Name : this.pvp.p2Name;
        const attackerName =
          attackerNum === 1 ? this.pvp.p1Name : this.pvp.p2Name;

        let winnerNum = defenderNum;
        let outcomeLabel = `🛡️ ${defenderName} удержал провинцию`;

        if (!defenderOk && attackerOk) {
          winnerNum = attackerNum;
          outcomeLabel = `⚔️ ${attackerName} забрал провинцию`;
        } else if (!defenderOk && !attackerOk) {
          winnerNum = 0;
          outcomeLabel = `🛡️ Оба ошиблись — провинция осталась за ${defenderName}`;
        }

        duelReveal = {
          trueAnswer: correct,
          p1Val: this.formatPlayerAnswerText(round.p1_answer),
          p2Val: this.formatPlayerAnswerText(round.p2_answer),
          p1Time: this.formatPlayerTimeText(round.p1_answer, round.p1_time),
          p2Time: this.formatPlayerTimeText(round.p2_answer, round.p2_time),
          p1Ok,
          p2Ok,
          winnerNum,
          outcomeLabel,
        };
        revealText = "Сравнение ответов";
      }

      await supabaseClient
        .from("matches")
        .update({
          current_round: {
            ...round,
            phase: "reveal",
            reveal_text: revealText,
            duel_reveal: duelReveal,
          },
        })
        .eq("id", match.id);
    },

    async resolveRoundOutcome(match, round) {
      let board = [...match.board_state];
      let p1Hp = match.player1_hp;
      let p2Hp = match.player2_hp;
      let summary = "";
      let castleHit = false;
      const provName = round.target_cell
        ? this.getProvinceName(round.target_cell)
        : "";

      if (round.conflict_type === "solo_neutral") {
        const attackerIsP1 =
          Number(match.attacker_id) === Number(match.player1_id);
        const attackerAns = attackerIsP1 ? round.p1_answer : round.p2_answer;
        const isOk =
          String(attackerAns) === String(round.q_shared.correct_answer);
        const attackerNum = attackerIsP1 ? 1 : 2;
        const attackerName = attackerIsP1 ? this.pvp.p1Name : this.pvp.p2Name;

        if (isOk) {
          board = board.map((c) =>
            c.id === round.target_cell ? { ...c, owner: attackerNum } : c,
          );
          summary = `${attackerName} захватывает провинцию ${provName}!`;
        } else {
          summary = `${attackerName} ошибается — провинция ${provName} осталась свободной.`;
        }
      } else if (round.conflict_type === "duel_attack") {
        const correct = String(round.q_shared.correct_answer);
        const attackerIsP1 =
          Number(match.attacker_id) === Number(match.player1_id);
        const defenderNum = attackerIsP1 ? 2 : 1;
        const attackerNum = attackerIsP1 ? 1 : 2;

        const p1Ok = String(round.p1_answer) === correct;
        const p2Ok = String(round.p2_answer) === correct;
        const defenderOk = defenderNum === 1 ? p1Ok : p2Ok;
        const attackerOk = attackerNum === 1 ? p1Ok : p2Ok;

        const defenderName =
          defenderNum === 1 ? this.pvp.p1Name : this.pvp.p2Name;
        const attackerName =
          attackerNum === 1 ? this.pvp.p1Name : this.pvp.p2Name;

        if (!defenderOk && attackerOk) {
          board = board.map((c) =>
            c.id === round.target_cell ? { ...c, owner: attackerNum } : c,
          );
          summary = `⚔️ ${attackerName} захватывает провинцию ${provName}!`;
        } else if (defenderOk) {
          summary = `🛡️ ${defenderName} защитил провинцию ${provName}!`;
        } else {
          summary = `🛡️ Оба ошиблись — провинция ${provName} осталась за ${defenderName}.`;
        }
      } else if (round.conflict_type === "castle") {
        const trueNum = Number(round.q_shared.correct_answer);
        const p1Has =
          round.p1_answer !== undefined && round.p1_answer !== "__TIMEOUT__";
        const p2Has =
          round.p2_answer !== undefined && round.p2_answer !== "__TIMEOUT__";
        const p1Diff = p1Has
          ? Math.abs(Number(round.p1_answer) - trueNum)
          : Infinity;
        const p2Diff = p2Has
          ? Math.abs(Number(round.p2_answer) - trueNum)
          : Infinity;
        const attackerIsP1 =
          Number(match.attacker_id) === Number(match.player1_id);

        const p1WinsCastle =
          p1Diff !== Infinity &&
          (p1Diff < p2Diff ||
            (p1Diff === p2Diff &&
              (round.p1_time || 20000) <= (round.p2_time || 20000)));
        const p2WinsCastle =
          p2Diff !== Infinity &&
          (p2Diff < p1Diff ||
            (p1Diff === p2Diff &&
              (round.p2_time || 20000) < (round.p1_time || 20000)));

        if (attackerIsP1 && p1WinsCastle) {
          p2Hp = Math.max(0, p2Hp - 1);
          castleHit = true;
          summary = `💥 ПРЯМОЕ ПОПАДАНИЕ! Замок ${this.pvp.p2Name} потерял 1 HP!`;
        } else if (!attackerIsP1 && p2WinsCastle) {
          p1Hp = Math.max(0, p1Hp - 1);
          castleHit = true;
          summary = `💥 ПРЯМОЕ ПОПАДАНИЕ! Замок ${this.pvp.p1Name} потерял 1 HP!`;
        } else {
          summary = `🛡️ Замок выстоял! Атака успешно отражена.`;
        }
      }

      const totalWarNow =
        match.is_total_war || board.every((c) => c.owner !== 0);
      const keepRoundFields = {
        used_question_ids: round.used_question_ids || [],
        ...(round.draw_offer_by ? { draw_offer_by: round.draw_offer_by } : {}),
      };

      if (p1Hp === 0 || p2Hp === 0) {
        const winnerId = p1Hp === 0 ? match.player2_id : match.player1_id;
        await supabaseClient
          .from("matches")
          .update({
            board_state: board,
            player1_hp: p1Hp,
            player2_hp: p2Hp,
            is_total_war: totalWarNow,
            status: "finished",
            winner_id: winnerId,
            current_round: {
              phase: "finished",
              finish_reason: "castle_destroyed",
              summary,
              castle_hit: castleHit,
            },
          })
          .eq("id", match.id);
      } else {
        await supabaseClient
          .from("matches")
          .update({
            board_state: board,
            player1_hp: p1Hp,
            player2_hp: p2Hp,
            is_total_war: totalWarNow,
            current_round: {
              ...keepRoundFields,
              phase: "round_result",
              summary,
              castle_hit: castleHit,
            },
          })
          .eq("id", match.id);
      }
    },

    exitToHub() {
      this.clearAllTimers();
      if (this.pvp.channel) supabaseClient.removeChannel(this.pvp.channel);
      this.screen = "hub";
    },
  },
}).mount("#app");
