import { Link, useLocation } from "wouter";
import { LayoutDashboard, List, Tags, PlusCircle, Wallet, CalendarDays } from "lucide-react";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/transactions", label: "Transactions", icon: List },
    { href: "/categories", label: "Categories", icon: Tags },
    { href: "/history", label: "History", icon: CalendarDays },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <aside className="w-full md:w-64 bg-sidebar border-r border-sidebar-border flex flex-col shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border shadow-sm">
          <Wallet className="h-6 w-6 text-green-500 mr-3" />
          <span className="font-bold text-lg tracking-tight text-sidebar-foreground">Finance Tracker</span>
        </div>
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center px-3 py-2.5 rounded-md transition-colors ${isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'}`}>
                <item.icon className={`h-5 w-5 mr-3 ${isActive ? 'text-green-500' : ''}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-sidebar-border bg-sidebar/50">
          <Link href="/add" className="flex items-center justify-center w-full bg-green-600 hover:bg-green-700 text-white rounded-md py-2.5 px-4 font-medium transition-colors shadow-sm">
            <PlusCircle className="h-5 w-5 mr-2" />
            Add Transaction
          </Link>
        </div>
      </aside>
      <main className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-y-auto">
        <div className="p-4 md:p-8 flex-1">
          <div className="max-w-6xl mx-auto h-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}