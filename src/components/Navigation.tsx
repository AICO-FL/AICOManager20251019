import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { 
  LayoutDashboard, 
  MessageSquare, 
  Users, 
  Files, 
  Bell,
  FileText,
  Settings,
  LogOut,
  School,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Printer,
  BarChart3
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

const navigation = [
  { name: 'ダッシュボード', href: '/dashboard', icon: LayoutDashboard },
  { name: 'AICO端末', href: '/terminals', icon: Users },
  { 
    name: '会話管理', 
    icon: MessageSquare,
    subItems: [
      { name: '会話統計分析', href: '/conversation/stats', icon: BarChart3 },
      { name: '会話ログ詳細', href: '/conversation/logs', icon: FileText }
    ]
  },
  { name: 'ファイル管理', href: '/files', icon: Files },
  { 
    name: 'プリント管理', 
    icon: Printer,
    subItems: [
      { name: 'プリンター管理', href: '/print/devices' },
      { name: 'テンプレート管理', href: '/print/templates' }
    ]
  },
  { name: 'アクション管理', href: '/actions', icon: Bell },
  { name: '通知テンプレート', href: '/templates', icon: FileText },
  { name: '先生モード', href: '/teacher', icon: School },
  { name: 'ユーザー設定', href: '/settings', icon: Settings },
];

interface NavigationProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export function Navigation({ sidebarOpen, setSidebarOpen, mobileMenuOpen, setMobileMenuOpen }: NavigationProps) {
  const location = useLocation();
  const logout = useAuthStore((state) => state.logout);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const handleLogout = () => {
    logout();
    localStorage.removeItem('auth_token');
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* モバイル用オーバーレイ */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* デスクトップ用サイドバー */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-white shadow-lg transition-all duration-300 ease-in-out hidden lg:flex lg:flex-col ${
          sidebarOpen ? 'w-64' : 'w-16'
        }`}
      >
        {/* ロゴエリア */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          {sidebarOpen && (
            <Link to="/dashboard" className="flex items-center" aria-label="Home">
              <img
                src="/logo.png"
                alt="AICO"
                className="h-8 w-auto"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const span = document.createElement('span');
                    span.className = 'text-xl font-bold text-indigo-600';
                    span.textContent = 'AICO';
                    parent.appendChild(span);
                  }
                }}
              />
            </Link>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors ${
              !sidebarOpen ? 'mx-auto' : ''
            }`}
            aria-label={sidebarOpen ? 'サイドバーを閉じる' : 'サイドバーを開く'}
          >
            {sidebarOpen ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </button>
        </div>

        {/* ナビゲーションメニュー */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            
            // サブメニューがある場合
            if ('subItems' in item) {
              const isDropdownOpen = openDropdown === item.name;
              const isSubItemActive = item.subItems?.some(subItem => location.pathname === subItem.href);
              
              return (
                <div key={item.name}>
                  <button
                    onClick={() => setOpenDropdown(isDropdownOpen ? null : item.name)}
                    className={`flex items-center w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isSubItemActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                    } ${!sidebarOpen ? 'justify-center' : ''}`}
                    title={!sidebarOpen ? item.name : undefined}
                  >
                    <Icon className={`w-5 h-5 flex-shrink-0 ${sidebarOpen ? 'mr-3' : ''}`} />
                    {sidebarOpen && (
                      <>
                        <span className="flex-1 text-left">{item.name}</span>
                        {isDropdownOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </>
                    )}
                  </button>
                  
                  {/* サブメニュー */}
                  {sidebarOpen && isDropdownOpen && (
                    <div className="ml-8 mt-1 space-y-1">
                      {item.subItems!.map((subItem) => {
                        const isActive = location.pathname === subItem.href;
                        const SubIcon = 'icon' in subItem ? subItem.icon : null;
                        return (
                          <Link
                            key={subItem.name}
                            to={subItem.href}
                            className={`flex items-center px-3 py-2 text-sm rounded-lg transition-colors ${
                              isActive
                                ? 'bg-indigo-50 text-indigo-700 font-medium'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                            }`}
                          >
                            {SubIcon && <SubIcon className="w-4 h-4 mr-2" />}
                            <span>{subItem.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
            
            // 通常のメニュー項目
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                } ${!sidebarOpen ? 'justify-center' : ''}`}
                title={!sidebarOpen ? item.name : undefined}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${sidebarOpen ? 'mr-3' : ''}`} />
                {sidebarOpen && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* ログアウトボタン */}
        <div className="p-4 border-t border-gray-200">
          <button
            onClick={handleLogout}
            className={`flex items-center w-full px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors ${
              !sidebarOpen ? 'justify-center' : ''
            }`}
            title={!sidebarOpen ? 'ログアウト' : undefined}
          >
            <LogOut className={`w-5 h-5 flex-shrink-0 ${sidebarOpen ? 'mr-3' : ''}`} />
            {sidebarOpen && <span>ログアウト</span>}
          </button>
        </div>
      </aside>

      {/* モバイル用サイドバー */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* ロゴエリア */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          <Link 
            to="/dashboard" 
            className="flex items-center"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Home"
          >
            <img
              src="/logo.png"
              alt="AICO"
              className="h-8 w-auto"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                target.style.display = 'none';
                const parent = target.parentElement;
                if (parent) {
                  const span = document.createElement('span');
                  span.className = 'text-xl font-bold text-indigo-600';
                  span.textContent = 'AICO';
                  parent.appendChild(span);
                }
              }}
            />
          </Link>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            aria-label="メニューを閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ナビゲーションメニュー */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            
            // サブメニューがある場合
            if ('subItems' in item) {
              const isDropdownOpen = openDropdown === item.name;
              const isSubItemActive = item.subItems?.some(subItem => location.pathname === subItem.href);
              
              return (
                <div key={item.name}>
                  <button
                    onClick={() => setOpenDropdown(isDropdownOpen ? null : item.name)}
                    className={`flex items-center w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isSubItemActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                    <span className="flex-1 text-left">{item.name}</span>
                    {isDropdownOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  
                  {/* サブメニュー */}
                  {isDropdownOpen && (
                    <div className="ml-8 mt-1 space-y-1">
                      {item.subItems!.map((subItem) => {
                        const isActive = location.pathname === subItem.href;
                        const SubIcon = 'icon' in subItem ? subItem.icon : null;
                        return (
                          <Link
                            key={subItem.name}
                            to={subItem.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center px-3 py-2 text-sm rounded-lg transition-colors ${
                              isActive
                                ? 'bg-indigo-50 text-indigo-700 font-medium'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                            }`}
                          >
                            {SubIcon && <SubIcon className="w-4 h-4 mr-2" />}
                            <span>{subItem.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
            
            // 通常のメニュー項目
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* ログアウトボタン */}
        <div className="p-4 border-t border-gray-200">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            <LogOut className="w-5 h-5 mr-3 flex-shrink-0" />
            <span>ログアウト</span>
          </button>
        </div>
      </aside>

      {/* モバイル用ヘッダー（ハンバーガーメニューボタン） */}
      <div className="fixed top-0 left-0 right-0 z-30 h-16 bg-white shadow-md lg:hidden flex items-center px-4">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          aria-label="メニューを開く"
        >
          <Menu className="w-6 h-6" />
        </button>
        <Link to="/dashboard" className="ml-4 flex items-center" aria-label="Home">
          <img
            src="/logo.png"
            alt="AICO"
            className="h-8 w-auto"
            onError={(e) => {
              const target = e.currentTarget as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent) {
                const span = document.createElement('span');
                span.className = 'text-xl font-bold text-indigo-600';
                span.textContent = 'AICO';
                parent.appendChild(span);
              }
            }}
          />
        </Link>
      </div>

      {/* モバイル用スペーサー */}
      <div className="h-16 lg:hidden" />
    </>
  );
}