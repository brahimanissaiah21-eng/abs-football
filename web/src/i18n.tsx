import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'en' | 'fr'
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'ar', label: 'ع' },
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
]

type Dict = Record<string, string>

const en: Dict = {
  appName: 'ABS Football',
  tagline: 'The coach’s workspace',
  login: 'Sign in', signup: 'Create account', logout: 'Sign out',
  email: 'Email', password: 'Password', confirmPassword: 'Confirm password', fullName: 'Full name',
  accountType: 'Account type', coach: 'Coach', student: 'Student',
  coachDesc: 'Plan, run and monitor training for your teams.',
  studentDesc: 'All coach tools, plus learning sections.',
  noAccount: 'No account yet?', haveAccount: 'Already have an account?',
  comingRoles: 'Players, scouts, technical directors and clubs are coming later.',
  save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', add: 'Add', close: 'Close', search: 'Search', all: 'All',
  saved: 'Saved', deleted: 'Deleted', loading: 'Loading…', confirmDelete: 'Delete this item? This cannot be undone.',
  required: 'Required field', minPass: 'At least 8 characters', passMismatch: 'Passwords do not match', invalidEmail: 'Invalid email',
  err_invalid_credentials: 'Wrong email or password', err_email_taken: 'This email is already registered',
  err_too_many_attempts: 'Too many attempts. Try again later.', err_generic: 'Something went wrong. Please try again.',
  err_network: 'Cannot reach the server',
  // nav
  nav_dashboard: 'Dashboard', nav_teams: 'My Teams', nav_planning: 'Training Planning', nav_sessions: 'Training Sessions',
  nav_exercises: 'Exercise Library', nav_physical: 'Physical Preparation', nav_load: 'Training Load', nav_players: 'Player Monitoring',
  nav_video: 'Video Analysis', nav_library: 'Scientific Library', nav_learning: 'Learning', nav_more: 'More', nav_profile: 'Profile',
  soonTitle: 'Coming in the next release', soonBody: 'This section is being built. Nothing here is a placeholder for real data.',
  // dashboard
  hello: 'Hello', teams: 'Teams', players: 'Players', exercises: 'Exercises', sessions: 'Sessions',
  upcoming: 'Upcoming sessions', recent: 'Recent sessions', loadAlerts: 'Load alerts', noAlerts: 'No load alerts.',
  getStarted: 'Get started', step1: 'Create your first team', step2: 'Add your players', step3: 'Build your exercise library', step4: 'Plan a session',
  nothingUpcoming: 'No upcoming sessions.', nothingRecent: 'No recent sessions.',
  // teams
  newTeam: 'New team', teamName: 'Team name', category: 'Category', season: 'Season', notes: 'Notes',
  noTeams: 'No teams yet', noTeamsHint: 'Create a team, then add its players.',
  addPlayer: 'Add player', editPlayer: 'Edit player', number: 'Number', position: 'Position', birthDate: 'Date of birth',
  height: 'Height (cm)', weight: 'Weight (kg)', foot: 'Preferred foot', right: 'Right', left: 'Left', both: 'Both', noPlayers: 'No players in this team yet',
  back: 'Back', importCsv: 'Import CSV', csvHint: 'Columns: name, number, position (one player per line)', playersCount: 'players',
  // exercises
  newExercise: 'New exercise', title: 'Title', objective: 'Objective', duration: 'Duration (min)', playersMin: 'Min players', playersMax: 'Max players',
  intensity: 'Intensity', low: 'Low', medium: 'Medium', high: 'High', description: 'Description', tags: 'Tags (comma separated)',
  noExercises: 'No exercises yet', noExercisesHint: 'Add the drills you use and reuse them in sessions.',
  cat_warmup: 'Warm-up', cat_technical: 'Technical', cat_tactical: 'Tactical', cat_physical: 'Physical', cat_game: 'Small-sided game', cat_setpiece: 'Set pieces', cat_recovery: 'Recovery',
  noResults: 'No results',
  // sessions
  newSession: 'New session', date: 'Date', time: 'Start time', team: 'Team', type: 'Type', status: 'Status',
  st_planned: 'Planned', st_done: 'Done', st_cancelled: 'Cancelled',
  type_training: 'Training', type_match: 'Match', type_recovery: 'Recovery', type_physical: 'Physical',
  sessionPlan: 'Session plan', addExercise: 'Add exercise', chooseExercise: 'Choose an exercise', noSessions: 'No sessions yet',
  noSessionsHint: 'Create a team first, then plan your first session.', needTeam: 'Create a team first.',
  attendance: 'Attendance', present: 'Present', absent: 'Absent', injured: 'Injured', excused: 'Excused', markAll: 'Mark all present',
  totalMin: 'Total planned', min: 'min', remove: 'Remove', moveUp: 'Move up', moveDown: 'Move down',
  // load
  rpe: 'RPE (0–10)', minutes: 'Minutes', sload: 'Load (AU)', enterLoad: 'Enter load', loadHint: 'Session RPE × minutes. Ask each player right after the session.',
  acute: 'Acute (7d)', chronic: 'Chronic (28d avg)', acwr: 'ACWR', monotony: 'Monotony', strain: 'Strain',
  flag_high: 'Spike', flag_low: 'Low', noLoadData: 'No load data yet. Record RPE from the session page.',
  loadChartTitle: 'Team load, last 8 weeks (AU per player)', needHistory: 'ACWR needs about 3 weeks of data',
  acwrExplain: 'ACWR compares last week with the 4-week average. Above 1.5 or below 0.8 is flagged. It is a decision aid, not a diagnosis.',
  selectTeam: 'Select a team',
  // planning
  today: 'Today', prev: 'Previous', next: 'Next',
  // profile
  profile: 'Profile', photo: 'Photo', uploadPhoto: 'Upload photo', personal: 'Personal information', professional: 'Professional information',
  phone: 'Phone', country: 'Country', city: 'City', license: 'Coaching license', experience: 'Years of experience', club: 'Club / Academy', specialty: 'Specialty', bio: 'About',
  language: 'Language', changePassword: 'Change password', currentPassword: 'Current password', newPassword: 'New password',
  dangerZone: 'Delete account', dangerBody: 'This permanently deletes your account and all your data.', deleteAccount: 'Delete my account',
  exportData: 'Export my data', passwordChanged: 'Password changed',
}

const fr: Dict = {
  appName: 'ABS Football', tagline: 'L’espace de travail de l’entraîneur',
  login: 'Se connecter', signup: 'Créer un compte', logout: 'Se déconnecter',
  email: 'E-mail', password: 'Mot de passe', confirmPassword: 'Confirmer le mot de passe', fullName: 'Nom complet',
  accountType: 'Type de compte', coach: 'Entraîneur', student: 'Étudiant',
  coachDesc: 'Planifiez, dirigez et suivez l’entraînement de vos équipes.',
  studentDesc: 'Tous les outils de l’entraîneur, plus des espaces d’apprentissage.',
  noAccount: 'Pas encore de compte ?', haveAccount: 'Vous avez déjà un compte ?',
  comingRoles: 'Joueurs, recruteurs, directeurs techniques et clubs arriveront plus tard.',
  save: 'Enregistrer', cancel: 'Annuler', delete: 'Supprimer', edit: 'Modifier', add: 'Ajouter', close: 'Fermer', search: 'Rechercher', all: 'Tous',
  saved: 'Enregistré', deleted: 'Supprimé', loading: 'Chargement…', confirmDelete: 'Supprimer cet élément ? Action irréversible.',
  required: 'Champ obligatoire', minPass: '8 caractères minimum', passMismatch: 'Les mots de passe diffèrent', invalidEmail: 'E-mail invalide',
  err_invalid_credentials: 'E-mail ou mot de passe incorrect', err_email_taken: 'Cet e-mail est déjà utilisé',
  err_too_many_attempts: 'Trop de tentatives. Réessayez plus tard.', err_generic: 'Une erreur est survenue. Réessayez.',
  err_network: 'Serveur injoignable',
  nav_dashboard: 'Tableau de bord', nav_teams: 'Mes équipes', nav_planning: 'Planification', nav_sessions: 'Séances',
  nav_exercises: 'Bibliothèque d’exercices', nav_physical: 'Préparation physique', nav_load: 'Charge d’entraînement', nav_players: 'Suivi des joueurs',
  nav_video: 'Analyse vidéo', nav_library: 'Bibliothèque scientifique', nav_learning: 'Apprentissage', nav_more: 'Plus', nav_profile: 'Profil',
  soonTitle: 'Disponible dans la prochaine version', soonBody: 'Cette section est en cours de construction. Aucune fausse donnée n’y est affichée.',
  hello: 'Bonjour', teams: 'Équipes', players: 'Joueurs', exercises: 'Exercices', sessions: 'Séances',
  upcoming: 'Prochaines séances', recent: 'Séances récentes', loadAlerts: 'Alertes de charge', noAlerts: 'Aucune alerte de charge.',
  getStarted: 'Pour commencer', step1: 'Créez votre première équipe', step2: 'Ajoutez vos joueurs', step3: 'Constituez votre bibliothèque d’exercices', step4: 'Planifiez une séance',
  nothingUpcoming: 'Aucune séance à venir.', nothingRecent: 'Aucune séance récente.',
  newTeam: 'Nouvelle équipe', teamName: 'Nom de l’équipe', category: 'Catégorie', season: 'Saison', notes: 'Notes',
  noTeams: 'Aucune équipe', noTeamsHint: 'Créez une équipe, puis ajoutez ses joueurs.',
  addPlayer: 'Ajouter un joueur', editPlayer: 'Modifier le joueur', number: 'Numéro', position: 'Poste', birthDate: 'Date de naissance',
  height: 'Taille (cm)', weight: 'Poids (kg)', foot: 'Pied fort', right: 'Droit', left: 'Gauche', both: 'Les deux', noPlayers: 'Aucun joueur dans cette équipe',
  back: 'Retour', importCsv: 'Importer un CSV', csvHint: 'Colonnes : nom, numéro, poste (un joueur par ligne)', playersCount: 'joueurs',
  newExercise: 'Nouvel exercice', title: 'Titre', objective: 'Objectif', duration: 'Durée (min)', playersMin: 'Joueurs min', playersMax: 'Joueurs max',
  intensity: 'Intensité', low: 'Faible', medium: 'Moyenne', high: 'Élevée', description: 'Description', tags: 'Étiquettes (séparées par des virgules)',
  noExercises: 'Aucun exercice', noExercisesHint: 'Ajoutez vos exercices et réutilisez-les dans vos séances.',
  cat_warmup: 'Échauffement', cat_technical: 'Technique', cat_tactical: 'Tactique', cat_physical: 'Physique', cat_game: 'Jeu réduit', cat_setpiece: 'Coups de pied arrêtés', cat_recovery: 'Récupération',
  noResults: 'Aucun résultat',
  newSession: 'Nouvelle séance', date: 'Date', time: 'Heure de début', team: 'Équipe', type: 'Type', status: 'Statut',
  st_planned: 'Prévue', st_done: 'Terminée', st_cancelled: 'Annulée',
  type_training: 'Entraînement', type_match: 'Match', type_recovery: 'Récupération', type_physical: 'Physique',
  sessionPlan: 'Plan de séance', addExercise: 'Ajouter un exercice', chooseExercise: 'Choisir un exercice', noSessions: 'Aucune séance',
  noSessionsHint: 'Créez d’abord une équipe, puis planifiez votre première séance.', needTeam: 'Créez d’abord une équipe.',
  attendance: 'Présences', present: 'Présent', absent: 'Absent', injured: 'Blessé', excused: 'Excusé', markAll: 'Tous présents',
  totalMin: 'Total prévu', min: 'min', remove: 'Retirer', moveUp: 'Monter', moveDown: 'Descendre',
  rpe: 'RPE (0–10)', minutes: 'Minutes', sload: 'Charge (UA)', enterLoad: 'Saisir la charge', loadHint: 'RPE de séance × minutes. Demandez à chaque joueur juste après la séance.',
  acute: 'Aiguë (7 j)', chronic: 'Chronique (moy. 28 j)', acwr: 'ACWR', monotony: 'Monotonie', strain: 'Contrainte',
  flag_high: 'Pic', flag_low: 'Faible', noLoadData: 'Aucune donnée de charge. Saisissez le RPE depuis la page de la séance.',
  loadChartTitle: 'Charge de l’équipe, 8 dernières semaines (UA par joueur)', needHistory: 'L’ACWR nécessite environ 3 semaines de données',
  acwrExplain: 'L’ACWR compare la dernière semaine à la moyenne sur 4 semaines. Au-dessus de 1,5 ou sous 0,8, une alerte s’affiche. C’est une aide à la décision, pas un diagnostic.',
  selectTeam: 'Choisir une équipe',
  today: 'Aujourd’hui', prev: 'Précédent', next: 'Suivant',
  profile: 'Profil', photo: 'Photo', uploadPhoto: 'Téléverser une photo', personal: 'Informations personnelles', professional: 'Informations professionnelles',
  phone: 'Téléphone', country: 'Pays', city: 'Ville', license: 'Diplôme d’entraîneur', experience: 'Années d’expérience', club: 'Club / Académie', specialty: 'Spécialité', bio: 'À propos',
  language: 'Langue', changePassword: 'Changer le mot de passe', currentPassword: 'Mot de passe actuel', newPassword: 'Nouveau mot de passe',
  dangerZone: 'Supprimer le compte', dangerBody: 'Cela supprime définitivement votre compte et toutes vos données.', deleteAccount: 'Supprimer mon compte',
  exportData: 'Exporter mes données', passwordChanged: 'Mot de passe modifié',
}

const ar: Dict = {
  appName: 'ABS Football', tagline: 'مساحة عمل المدرب',
  login: 'تسجيل الدخول', signup: 'إنشاء حساب', logout: 'تسجيل الخروج',
  email: 'البريد الإلكتروني', password: 'كلمة المرور', confirmPassword: 'تأكيد كلمة المرور', fullName: 'الاسم الكامل',
  accountType: 'نوع الحساب', coach: 'مدرب', student: 'طالب',
  coachDesc: 'خطّط ونفّذ وتابع التدريب لفرقك.',
  studentDesc: 'جميع أدوات المدرب مع أقسام للتعلّم.',
  noAccount: 'ليس لديك حساب؟', haveAccount: 'لديك حساب بالفعل؟',
  comingRoles: 'حسابات اللاعبين والكشافين والمديرين الفنيين والأندية قادمة لاحقاً.',
  save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', edit: 'تعديل', add: 'إضافة', close: 'إغلاق', search: 'بحث', all: 'الكل',
  saved: 'تم الحفظ', deleted: 'تم الحذف', loading: 'جارٍ التحميل…', confirmDelete: 'هل تريد حذف هذا العنصر؟ لا يمكن التراجع.',
  required: 'حقل مطلوب', minPass: '8 أحرف على الأقل', passMismatch: 'كلمتا المرور غير متطابقتين', invalidEmail: 'بريد إلكتروني غير صالح',
  err_invalid_credentials: 'البريد أو كلمة المرور غير صحيحة', err_email_taken: 'هذا البريد مسجّل مسبقاً',
  err_too_many_attempts: 'محاولات كثيرة. حاول لاحقاً.', err_generic: 'حدث خطأ. حاول مرة أخرى.',
  err_network: 'تعذّر الاتصال بالخادم',
  nav_dashboard: 'لوحة التحكم', nav_teams: 'فرقي', nav_planning: 'التخطيط التدريبي', nav_sessions: 'الحصص التدريبية',
  nav_exercises: 'مكتبة التمارين', nav_physical: 'الإعداد البدني', nav_load: 'الحمل التدريبي', nav_players: 'متابعة اللاعبين',
  nav_video: 'تحليل الفيديو', nav_library: 'المكتبة العلمية', nav_learning: 'التعلّم', nav_more: 'المزيد', nav_profile: 'الملف الشخصي',
  soonTitle: 'قادم في الإصدار التالي', soonBody: 'هذا القسم قيد البناء. لا توجد هنا بيانات وهمية.',
  hello: 'مرحباً', teams: 'الفرق', players: 'اللاعبون', exercises: 'التمارين', sessions: 'الحصص',
  upcoming: 'الحصص القادمة', recent: 'الحصص الأخيرة', loadAlerts: 'تنبيهات الحمل', noAlerts: 'لا توجد تنبيهات حمل.',
  getStarted: 'ابدأ من هنا', step1: 'أنشئ فريقك الأول', step2: 'أضف لاعبيك', step3: 'ابنِ مكتبة تمارينك', step4: 'خطّط لحصة',
  nothingUpcoming: 'لا توجد حصص قادمة.', nothingRecent: 'لا توجد حصص حديثة.',
  newTeam: 'فريق جديد', teamName: 'اسم الفريق', category: 'الفئة', season: 'الموسم', notes: 'ملاحظات',
  noTeams: 'لا توجد فرق بعد', noTeamsHint: 'أنشئ فريقاً ثم أضف لاعبيه.',
  addPlayer: 'إضافة لاعب', editPlayer: 'تعديل اللاعب', number: 'الرقم', position: 'المركز', birthDate: 'تاريخ الميلاد',
  height: 'الطول (سم)', weight: 'الوزن (كغ)', foot: 'القدم المفضلة', right: 'اليمنى', left: 'اليسرى', both: 'كلتاهما', noPlayers: 'لا يوجد لاعبون في هذا الفريق',
  back: 'رجوع', importCsv: 'استيراد CSV', csvHint: 'الأعمدة: الاسم، الرقم، المركز (لاعب في كل سطر)', playersCount: 'لاعباً',
  newExercise: 'تمرين جديد', title: 'العنوان', objective: 'الهدف', duration: 'المدة (دقيقة)', playersMin: 'أقل عدد لاعبين', playersMax: 'أكثر عدد لاعبين',
  intensity: 'الشدة', low: 'منخفضة', medium: 'متوسطة', high: 'عالية', description: 'الوصف', tags: 'وسوم (مفصولة بفواصل)',
  noExercises: 'لا توجد تمارين بعد', noExercisesHint: 'أضف تمارينك وأعد استخدامها في الحصص.',
  cat_warmup: 'إحماء', cat_technical: 'فني', cat_tactical: 'تكتيكي', cat_physical: 'بدني', cat_game: 'لعب مصغّر', cat_setpiece: 'كرات ثابتة', cat_recovery: 'استشفاء',
  noResults: 'لا توجد نتائج',
  newSession: 'حصة جديدة', date: 'التاريخ', time: 'وقت البدء', team: 'الفريق', type: 'النوع', status: 'الحالة',
  st_planned: 'مخططة', st_done: 'منفذة', st_cancelled: 'ملغاة',
  type_training: 'تدريب', type_match: 'مباراة', type_recovery: 'استشفاء', type_physical: 'بدني',
  sessionPlan: 'خطة الحصة', addExercise: 'إضافة تمرين', chooseExercise: 'اختر تمريناً', noSessions: 'لا توجد حصص بعد',
  noSessionsHint: 'أنشئ فريقاً أولاً ثم خطّط لأول حصة.', needTeam: 'أنشئ فريقاً أولاً.',
  attendance: 'الحضور', present: 'حاضر', absent: 'غائب', injured: 'مصاب', excused: 'معذور', markAll: 'الجميع حاضر',
  totalMin: 'المجموع المخطط', min: 'د', remove: 'إزالة', moveUp: 'أعلى', moveDown: 'أسفل',
  rpe: 'RPE (0–10)', minutes: 'الدقائق', sload: 'الحمل (وحدة)', enterLoad: 'إدخال الحمل', loadHint: 'RPE الحصة × الدقائق. اسأل كل لاعب بعد الحصة مباشرة.',
  acute: 'الحاد (7 أيام)', chronic: 'المزمن (متوسط 28 يوماً)', acwr: 'ACWR', monotony: 'الرتابة', strain: 'الإجهاد',
  flag_high: 'ارتفاع', flag_low: 'منخفض', noLoadData: 'لا توجد بيانات حمل. سجّل RPE من صفحة الحصة.',
  loadChartTitle: 'حمل الفريق في آخر 8 أسابيع (وحدة لكل لاعب)', needHistory: 'يحتاج ACWR إلى نحو 3 أسابيع من البيانات',
  acwrExplain: 'يقارن ACWR الأسبوع الأخير بمتوسط 4 أسابيع. فوق 1.5 أو دون 0.8 يظهر تنبيه. هو أداة مساعدة للقرار وليس تشخيصاً.',
  selectTeam: 'اختر فريقاً',
  today: 'اليوم', prev: 'السابق', next: 'التالي',
  profile: 'الملف الشخصي', photo: 'الصورة', uploadPhoto: 'رفع صورة', personal: 'المعلومات الشخصية', professional: 'المعلومات المهنية',
  phone: 'الهاتف', country: 'الدولة', city: 'المدينة', license: 'شهادة التدريب', experience: 'سنوات الخبرة', club: 'النادي / الأكاديمية', specialty: 'التخصص', bio: 'نبذة',
  language: 'اللغة', changePassword: 'تغيير كلمة المرور', currentPassword: 'كلمة المرور الحالية', newPassword: 'كلمة المرور الجديدة',
  dangerZone: 'حذف الحساب', dangerBody: 'سيؤدي هذا إلى حذف حسابك وجميع بياناتك نهائياً.', deleteAccount: 'حذف حسابي',
  exportData: 'تصدير بياناتي', passwordChanged: 'تم تغيير كلمة المرور',
}

const DICTS: Record<Lang, Dict> = { ar, fr, en }

type Ctx = { lang: Lang; dir: 'rtl' | 'ltr'; setLang: (l: Lang) => void; t: (k: string, vars?: Record<string, string | number>) => string }
const I18nCtx = createContext<Ctx>(null as never)

const initial = (): Lang => {
  try {
    const s = localStorage.getItem('abs_lang')
    if (s === 'ar' || s === 'en' || s === 'fr') return s
  } catch { /* storage unavailable */ }
  return 'ar'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr'
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { localStorage.setItem('abs_lang', l) } catch { /* ignore */ }
  }, [])
  const t = useCallback(
    (k: string, vars?: Record<string, string | number>) => {
      let s = DICTS[lang][k] ?? en[k] ?? k
      if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b))
      return s
    },
    [lang],
  )
  const value = useMemo(() => ({ lang, dir, setLang, t }), [lang, dir, setLang, t])
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}

export const useI18n = () => useContext(I18nCtx)

export function fmtDate(d: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  const [y, m, day] = d.split('-').map(Number)
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-DZ-u-nu-latn' : lang, { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day)))
}
