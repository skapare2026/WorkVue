import { Link, useRouterState } from "@tanstack/react-router";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { crumbsFor } from "@/lib/nav";

export function Crumbs() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const c = crumbsFor(path);
  if (c.length < 2 || path === "/dashboard") return null;
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        <BreadcrumbItem><BreadcrumbLink asChild><Link to="/dashboard">Home</Link></BreadcrumbLink></BreadcrumbItem>
        {c.map((t, i) => (
          <span key={t} className="contents">
            <BreadcrumbSeparator />
            <BreadcrumbItem>{i === c.length - 1 ? <BreadcrumbPage>{t}</BreadcrumbPage> : <span>{t}</span>}</BreadcrumbItem>
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
