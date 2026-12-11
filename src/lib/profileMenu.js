const shortcuts = {
  owner: { href: '/dashboard/owner', label: 'owner_panel', icon: '👑' },
  institution: { href: '/dashboard/manager', label: 'manager_panel', icon: '🏫' },
  studio: { href: '/dashboard/creator', label: 'creator_studio', icon: '🎬' },
  quizzes: { href: '/dashboard/quizzes', label: 'manage_quizzes', icon: '📝' },
  home: { href: '/', label: 'home_nav', icon: '🏠' },
  practice: { href: '/dashboard/arena-de-questoes', label: 'nav_practice', icon: '🎯', testId: 'user-menu-practice' },
  host: { href: '/game/host', label: 'create_live_room', icon: '🎮' },
  hub: { href: '/dashboard', label: 'nav_player_hub', icon: '🏠' },
  arena: { href: '/arena', label: 'monthly_arena', icon: '⚔️' },
  pin: { href: '/game/play', label: 'join_pin', icon: '🔢' },
  courses: { href: '/dashboard/courses', label: 'courses_materials', icon: '🎓' },
  achievements: { href: '/dashboard/achievements', label: 'my_achievements', icon: '🏅' },
  plans: { href: '/planos', label: 'plans_subscriptions', icon: '💎' },
  settings: { href: '/completar-perfil', label: 'settings', icon: '⚙️' },
};

const priorities = {
  free: ['hub', 'practice', 'pin', 'host'],
  student_pro: ['practice', 'hub', 'courses', 'pin', 'host'],
  creator_pro: ['host', 'quizzes', 'studio', 'hub'],
  institutional: ['institution', 'host', 'quizzes', 'hub'],
  owner: ['owner', 'hub', 'host', 'quizzes'],
};

export function getProfileMenu({ plan, isOwner, isManager, isEducator, isHomePage }) {
  // Os atalhos administrativos seguem as mesmas regras usadas pelo cabeçalho.
  const profile = isOwner ? 'owner' : isManager ? 'institutional' : isEducator ? 'creator_pro'
    : plan === 'student_pro' ? 'student_pro' : 'free';
  const main = priorities[profile];
  const available = [
    ...(!isHomePage ? ['home'] : []),
    'practice', 'host', 'hub', 'arena', 'pin', 'courses', 'achievements',
    ...(isEducator ? ['quizzes', 'studio'] : []),
  ];

  return [
    main.map((key) => shortcuts[key]),
    available.filter((key) => !main.includes(key)).map((key) => shortcuts[key]),
    [shortcuts.plans, shortcuts.settings],
  ];
}
