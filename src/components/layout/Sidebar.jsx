import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  Box,
  Tags,
  MapPin,
  UserCheck,
  HardHat,
  GraduationCap,
  ClipboardCheck,
  Users,
  Calendar,
  MessageSquare,
  Headphones,
  BookOpen,
  ShieldAlert,
  CreditCard,
  Settings,
  Sparkles,
  ExternalLink,
  TrendingUp,
  Inbox,
  Target,
  Folder,
  X,
} from 'lucide-react';
import {
  NoTechHvacLogo,
  NoTechHvacIcon,
  NoTechWordmarkEst2022,
} from '../../assets/logos';
import { useApp } from '../../context/AppContext';
import { MockService } from '../../data/mockService';

export const Sidebar = () => {
  const { sidebarCollapsed, setSidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useApp();
  const location = useLocation();
  const [hoveredTab, setHoveredTab] = React.useState(null);

  React.useEffect(() => {
    if (!sidebarCollapsed) {
      setHoveredTab(null);
    }
  }, [sidebarCollapsed]);

  // Dynamic count of pending allocation requests for active round
  const pendingAllocationsCount = React.useMemo(() => {
    try {
      const activeRound = MockService.getFundingRound();
      return MockService.getAllocationRequests().filter(
        r => r.status === 'Pending' && (!activeRound?.name || r.round === activeRound.name)
      ).length;
    } catch {
      return 1;
    }
  }, [location.pathname]);

  const navSections = [
    {
      group: 'OPERATIONS',
      items: [
        { path: '/', label: 'Overview', icon: LayoutDashboard },
        { path: '/reservations', label: 'Reservations', icon: Layers },
        { path: '/installations-qc', label: 'Installations & QC', icon: ClipboardCheck },
      ],
    },
    {
      group: 'CATALOG & AVAILABILITY',
      items: [
        { path: '/units', label: 'Units & Compartments', icon: Box },
        { path: '/pricing', label: 'Pricing & Options', icon: Tags },
        { path: '/regions', label: 'Service Regions', icon: MapPin },
        { path: '/scheduling', label: 'Time Slots', icon: Calendar },
      ],
    },
    {
      group: 'ADMINISTRATION',
      items: [
        { path: '/users-roles', label: 'User Management', icon: ShieldAlert },
        { path: '/payments', label: 'Transactions', icon: CreditCard },
      ],
    },
    {
      group: 'CUSTOMERS',
      items: [
        { path: '/customers', label: 'Customer Management', icon: Users },
        { path: '/support-requests', label: 'Support Requests', icon: Headphones },
        { path: '/inquiries-chatbot', label: 'AI Chatbot', icon: MessageSquare },
        { path: '/popular-topics', label: 'Popular Topics / FAQ', icon: BookOpen },
      ],
    },
    {
      group: 'CONTRACTOR NETWORK',
      items: [
        { path: '/contractor-approvals', label: 'Contractor Approvals', icon: UserCheck },
        { path: '/contractors', label: 'Contractor Management', icon: HardHat },
        { path: '/training-questionnaire', label: 'Training & Assessments', icon: GraduationCap },
      ],
    },
    {
      group: 'INVESTORS',
      items: [
        // { path: '/investor-overview', label: 'Investor Overview', icon: TrendingUp },
        { path: '/investors', label: 'Investor Management', icon: Users },
        { path: '/allocation-requests', label: 'Allocation Requests', icon: Inbox },
        { path: '/funding-round', label: 'Funding Round', icon: Target },
        { path: '/data-room', label: 'Data Room', icon: Folder },
      ],
    },
    {
      group: 'SYSTEM',
      items: [
        { path: '/settings', label: 'System Settings', icon: Settings },
      ],
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 transition-all duration-300 ease-in-out flex flex-col justify-between glass-panel-dark text-slate-300 overflow-x-hidden ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[268px]'
          } w-[280px] max-w-[85vw] ${mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Top: Logo Header */}
        <div className="py-4 flex items-center justify-center flex-shrink-0 transition-all duration-300 relative px-4">
          <NavLink
            to="/"
            onClick={() => {
              if (sidebarCollapsed) setSidebarCollapsed(false);
            }}
            className="flex items-center justify-center min-w-0 group"
            title="No-Tech HVAC Admin Console"
          >
            {/* Icon only when collapsed, full lockup when expanded */}
            {sidebarCollapsed ? (
              <img
                src="/updated favicon.png"
                alt="No-Tech HVAC"
                className="h-8 w-8 object-contain select-none flex-shrink-0"
              />
            ) : (
              <svg
                viewBox="0 0 320 78"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-10 w-auto flex-shrink-0 select-none"
                aria-label="No-Tech HVAC Systems"
              >
                {/* N */}
                <path
                  d="M10 8H24L45 33.5V8H57V46H43L22 20.5V46H10V8Z"
                  fill="#FFFFFF"
                />
                {/* Orange slash on N */}
                <polygon
                  points="23.5,27 23.5,46 33,46 33,38.5"
                  fill="#D14924"
                />

                {/* O */}
                <path
                  d="M72 8H103C107.4 8 111 11.6 111 16V38C111 42.4 107.4 46 103 46H72C67.6 46 64 42.4 64 38V16C64 11.6 67.6 8 72 8ZM76 18V36H99V18H76Z"
                  fill="#FFFFFF"
                />

                {/* T */}
                <path
                  d="M117 8H161V18H145V46H133V18H117V8Z"
                  fill="#FFFFFF"
                />

                {/* E */}
                <path
                  d="M167 8H206V18H179V22.5H199V31.5H179V36H206V46H167V8Z"
                  fill="#FFFFFF"
                />

                {/* C */}
                <path
                  d="M220 8H253V18H224V36H253V46H220C215.6 46 212 42.4 212 38V16C212 11.6 215.6 8 220 8Z"
                  fill="#FFFFFF"
                />

                {/* H */}
                <path
                  d="M260 8H272V22H292V8H304V46H292V32H272V46H260V8Z"
                  fill="#FFFFFF"
                />

                {/* TM */}
                <text
                  x="307"
                  y="14"
                  fill="#CBD5E1"
                  fontSize="7.5"
                  fontWeight="600"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  TM
                </text>

                {/* Flanking lines + HVAC SYSTEMS */}
                <line x1="10" y1="57" x2="72" y2="57" stroke="#64748B" strokeWidth="1.5" />
                <text
                  x="157"
                  y="60.5"
                  textAnchor="middle"
                  fill="#E2E8F0"
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="4.5"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  HVAC SYSTEMS
                </text>
                <line x1="242" y1="57" x2="304" y2="57" stroke="#64748B" strokeWidth="1.5" />

                {/* ENGINEERED FOR SIMPLICITY. */}
                <text
                  x="157"
                  y="73.5"
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="7.5"
                  fontWeight="500"
                  letterSpacing="3.4"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  ENGINEERED FOR SIMPLICITY.
                </text>
              </svg>
            )}
          </NavLink>

          {/* Mobile close button */}
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 lg:hidden flex-shrink-0 absolute right-3"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Middle: Navigation Links */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden px-3 pt-3 pb-7 transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'space-y-0.5' : 'space-y-3.5'}`}>
          {navSections.map((sec, secIdx) => (
            <div
              key={sec.group || secIdx}
              className={`space-y-0.5 ${secIdx > 0 && !sidebarCollapsed ? 'pt-3 border-t border-white/[0.06]' : ''}`}
            >
              <div
                className={`px-3 flex items-center justify-between overflow-hidden transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'max-h-0 opacity-0 pb-0' : 'max-h-8 opacity-100 pb-1'
                  }`}
              >
                <span className="text-[10px] font-sans font-semibold tracking-wider text-slate-400/80 uppercase whitespace-nowrap">
                  {sec.group}
                </span>
                {sec.badge && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#9CB35F]/15 text-[#D8E6AF] border border-[#9CB35F]/35 uppercase font-bold whitespace-nowrap">
                    {sec.badge}
                  </span>
                )}
              </div>

              {sec.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.path ||
                      location.pathname.startsWith(`${item.path}/`);

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    onMouseEnter={(e) => {
                      if (!sidebarCollapsed) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredTab({
                        label: item.label,
                        top: rect.top + rect.height / 2,
                      });
                    }}
                    onMouseLeave={() => setHoveredTab(null)}
                    className={`flex items-center py-2 rounded-xl text-xs transition-all duration-200 ease-in-out group relative overflow-hidden ${isActive
                      ? 'bg-[#5A633C] text-white font-semibold shadow-sm'
                      : 'text-slate-300 font-medium hover:text-white hover:bg-white/[0.06]'
                      } ${sidebarCollapsed ? 'pl-[15px] pr-0 gap-0' : 'pl-3 pr-3 gap-3'}`}
                  >
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 transition-transform group-hover:scale-105 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#A4A77E]'
                        }`}
                    />

                    <span
                      className={`truncate font-sans whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'w-0 max-w-0 opacity-0 flex-none' : 'max-w-[180px] opacity-100 flex-1'
                        }`}
                    >
                      {item.label}
                    </span>

                    {/* Numeric badges */}
                    {item.countBadge && (
                      <span
                        className={`text-[10px] font-mono font-bold rounded-full overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${sidebarCollapsed
                          ? 'w-0 max-w-0 opacity-0 px-0 border-0'
                          : 'max-w-[40px] opacity-100 px-1.5 py-0.2'
                          } ${item.alertBadge
                            ? 'bg-[#B4443C] text-white'
                            : 'bg-white/15 text-white border border-white/25'
                          }`}
                      >
                        {item.countBadge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* Floating tab label popup when sidebar is collapsed */}
      {sidebarCollapsed && hoveredTab && (
        <div
          role="tooltip"
          style={{ top: `${hoveredTab.top}px` }}
          className="hidden lg:flex items-center fixed left-[80px] -translate-y-1/2 z-50 pointer-events-none"
        >
          <span className="w-2 h-2 rotate-45 bg-[#1E2228] dark:bg-white border-l border-b border-white/15 dark:border-slate-200 -mr-1 z-10" />
          <div className="px-3 py-1.5 rounded-lg bg-[#1E2228] dark:bg-white text-white dark:text-slate-900 text-xs font-medium whitespace-nowrap border border-white/15 dark:border-slate-200 shadow-xl">
            {hoveredTab.label}
          </div>
        </div>
      )}
    </>
  );
};
