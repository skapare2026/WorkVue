import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar,
} from "@/components/ui/sidebar";
import { BrandCrest } from "@/components/brand-crest";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { visibleNav } from "@/lib/nav";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useCompany, useDisabledModules, usePendingCounts } from "@/hooks/use-workspace";

export function AppSidebar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const me = useMyRoles();
  const disabled = useDisabledModules();
  const counts = usePendingCounts();
  const co = useCompany().data;
  const { isMobile, setOpenMobile } = useSidebar();
  const groups = me.loading ? [] : visibleNav(me.roles, disabled, me.isPlatformStaff);
  const close = () => { if (isMobile) setOpenMobile(false); };
  const active = (url: string) => path === url || (url === "/employees" && path.startsWith("/employees/"));
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-1 py-2">
          <BrandCrest className="size-8 shrink-0 rounded-md" />
          <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
            <div className="font-display text-sm font-bold text-sidebar-accent-foreground">WORKVUE</div>
            <div className="mb-1 whitespace-nowrap text-[10px] text-sidebar-foreground/70">Smarter HR. Connected Workforce.</div>
            <div className="truncate text-xs text-sidebar-foreground/70">{co ? `${co.name} · ${co.company_code}` : "…"}</div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((g) => {
          const open = g.items.some((i) => active(i.url) || i.children?.some((c) => active(c.url))) || g.key !== "platform";
          return (
            <Collapsible key={g.key} defaultOpen={open} className="group/collapsible">
              <SidebarGroup>
                <SidebarGroupLabel asChild className="text-sidebar-foreground/60">
                  <CollapsibleTrigger className="flex w-full items-center">{g.title}<ChevronDown className="ml-auto size-3.5 transition-transform group-data-[state=open]/collapsible:rotate-180" /></CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {g.items.map((item) => {
                        const n = item.counter ? counts[item.counter] : 0;
                        return (
                          <SidebarMenuItem key={item.url}>
                            <SidebarMenuButton asChild isActive={active(item.url)} tooltip={item.title}
                              className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground">
                              <Link to={item.url} onClick={close}><item.icon /><span>{item.title}</span></Link>
                            </SidebarMenuButton>
                            {n > 0 && <SidebarMenuBadge className="rounded-full bg-warning px-1.5 text-[10px] font-bold text-foreground" aria-label={`${n} pending`}>{n}</SidebarMenuBadge>}
                            {!!item.children?.length && (
                              <SidebarMenuSub>
                                {item.children.map((c) => (
                                  <SidebarMenuSubItem key={c.url}>
                                    <SidebarMenuSubButton asChild isActive={active(c.url)}><Link to={c.url} onClick={close}><span>{c.title}</span></Link></SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                ))}
                              </SidebarMenuSub>
                            )}
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>
      <SidebarFooter>
        <p className="px-2 pb-1 text-xs text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">Developed by Skapare Group</p>
      </SidebarFooter>
    </Sidebar>
  );
}
