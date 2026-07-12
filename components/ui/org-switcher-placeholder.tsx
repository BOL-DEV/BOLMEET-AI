"use client";

import * as React from "react";
import { ChevronDown, Plus, Users, Building, Settings, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Organization {
  id: string;
  name: string;
  slug: string;
}

const mockOrganizations: Organization[] = [
  { id: "1", name: "Acme Corporation", slug: "acme" },
  { id: "2", name: "Stark Industries", slug: "stark" },
];

export function OrgSwitcherPlaceholder() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [activeOrg, setActiveOrg] = React.useState<Organization>(mockOrganizations[0]);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium rounded-lg border border-border/40 hover:bg-secondary/50 transition-colors text-left focus:outline-none"
      >
        <div className="flex items-center space-x-2.5 overflow-hidden">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-indigo-600 text-white font-bold text-xs shrink-0">
            {activeOrg.name.charAt(0)}
          </div>
          <span className="truncate text-zinc-200">{activeOrg.name}</span>
        </div>
        <ChevronDown className="w-4 h-4 ml-2 text-zinc-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-border/80 bg-zinc-950 p-1.5 shadow-xl animate-in fade-in slide-in-from-top-1 duration-100">
          <div className="px-2 py-1.5 text-xs font-semibold text-zinc-500">
            Workspaces
          </div>
          <div className="space-y-1">
            {mockOrganizations.map((org) => (
              <button
                key={org.id}
                onClick={() => {
                  setActiveOrg(org);
                  setIsOpen(false);
                }}
                className={cn(
                  "flex items-center justify-between w-full px-2.5 py-1.5 text-sm rounded-lg hover:bg-secondary/70 transition-colors text-left",
                  activeOrg.id === org.id ? "text-zinc-100 bg-secondary/30" : "text-zinc-400"
                )}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded bg-zinc-800 text-zinc-300 font-semibold text-2xs">
                    {org.name.charAt(0)}
                  </div>
                  <span>{org.name}</span>
                </div>
                {activeOrg.id === org.id && <Check className="w-3.5 h-3.5 text-indigo-500" />}
              </button>
            ))}
          </div>

          <div className="h-px my-1.5 bg-border/40" />

          <button
            onClick={() => alert("Creating organization flow...")}
            className="flex items-center w-full px-2.5 py-1.5 text-xs text-zinc-400 rounded-lg hover:bg-secondary/70 transition-colors text-left"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Workspace
          </button>
        </div>
      )}
    </div>
  );
}
