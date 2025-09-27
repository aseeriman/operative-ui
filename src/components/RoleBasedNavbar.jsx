"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase-browser";
import { Roles } from "@/lib/roles";

export default function RoleBasedNavbar() {
  const [roles, setRoles] = useState([]);          // always array
  const [isAdmin, setIsAdmin] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    fetchUserData();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log("Auth state changed:", event);

        if (event === "SIGNED_OUT" || event === "USER_DELETED") {
          setRoles([]);
          setIsAdmin(false);
          setUserEmail("");
          router.push("/login");
        } else if (event === "SIGNED_IN" && session) {
          await fetchUserProfile(session.user.id);
        } else if (event === "TOKEN_REFRESHED") {
          await fetchUserData();
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [router]);


  
  const fetchUserProfile = async (userId) => {
    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role, roles, employee_code")
        .eq("id", userId)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        if (error.code === "PGRST116") {
          await supabase.auth.signOut();
          router.push("/login");
        }
        return;
      }

      const arrayRoles = Array.isArray(profile.roles) ? profile.roles : (profile.roles ? [profile.roles] : []);
      const adminFlag = profile.role === "admin" || arrayRoles.includes("admin");

      setIsAdmin(adminFlag);
      setRoles(arrayRoles.filter(r => r !== "admin"));

      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserEmail(user.email || "");
    } catch (err) {
      console.error("Error fetching user profile:", err);
    } finally {
      setIsLoading(false);
    }
  };

// Add this function near the top of the component
const checkAuthAndRedirect = async () => {
  try {
    setIsLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      router.push('/login');
      return false;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return false;
    }
    
    setUserEmail(user.email || '');
    
    // Get or create profile
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role, roles, employee_code')
      .eq('id', user.id)
      .single();

    if (error && error.code === 'PGRST116') {
      // Profile doesn't exist, create one
      const employeeCode = user.email.split('@')[0];
      const { error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          employee_code: employeeCode,
          role: 'worker',
          roles: ['printing']
        });

      if (insertError) {
        console.error('Error creating profile:', insertError);
        await supabase.auth.signOut();
        router.push('/login');
        return false;
      }
      
      // Set basic roles for new user
      setIsAdmin(false);
      setRoles(['printing']);
      return true;
    } else if (error) {
      console.error('Error fetching profile:', error);
      await supabase.auth.signOut();
      router.push('/login');
      return false;
    }

    const arrayRoles = Array.isArray(profile.roles) ? 
      profile.roles : 
      (profile.roles ? [profile.roles] : []);
    
    const adminFlag = profile.role === 'admin' || arrayRoles.includes('admin');
    
    setIsAdmin(adminFlag);
    setRoles(arrayRoles.filter(r => r !== 'admin'));
    return true;
    
  } catch (err) {
    console.error('Error in auth check:', err);
    router.push('/login');
    return false;
  } finally {
    setIsLoading(false);
  }
};

// Replace the fetchUserData function with:
const fetchUserData = async () => {
  await checkAuthAndRedirect();
};

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      router.push("/login");
    } catch (error) {
      console.error("Error during logout:", error);
    }
  };

  // Admin pages (all access)
  const adminPages = [
    { name: "Dashboard", path: "/admin/dashboard" },
    { name: "Job Form", path: "/main/jobForm" },
    { name: "Pre-Press", path: "/pre_press" },
    { name: "Plates", path: "/plates" },
    { name: "Card Cutting", path: "/card_cutting" },
    { name: "Printing", path: "/printing" },
    { name: "Pasting", path: "/pasting" },
    { name: "Sorting", path: "/sorting" },
    { name: "Reports", path: "/reports" },
    { name: "Machine Info", path: "/machineinfo" }
  ];

  // Role → page map (workers see only their assigned roles; can be multiple)
  const roleToPage = {
    printing:     { name: "Printing", path: "/printing" },
    cutting:      { name: "Cutting", path: "/cutting" },
    pasting:      { name: "Pasting", path: "/pasting" },
    lamination:   { name: "Lamination", path: "/lamination" },
    prepress:     { name: "Pre-Press", path: "/pre_press" },
    plates:       { name: "Plates", path: "/plates" },
    card_cutting: { name: "Card Cutting", path: "/card_cutting" },
    sorting:      { name: "Sorting", path: "/sorting" },
  };

  const workerPages = roles
    .map(r => roleToPage[r])
    .filter(Boolean);

  const pagesToShow = isAdmin ? adminPages : workerPages;

  const panelTitle = isAdmin
    ? "ADMIN PANEL"
    : (roles.length === 1 ? `${(roles[0] || "").toUpperCase()} PANEL` : "WORKER PANEL");

  if (isLoading) {
    return (
      <div className="bg-blue-600 text-white py-3 px-4">
        <div className="flex justify-between items-center">
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  if (!isAdmin && roles.length === 0) {
    return (
      <div className="bg-blue-600 text-white py-3 px-4">
        <div className="flex justify-between items-center">
          <span className="text-sm">Redirecting to login...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-blue-600 text-white py-3 px-4 shadow-md">
      <div className="flex justify-between items-center">
        {/* Left - Title */}
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium">{panelTitle}</span>
        </div>

        {/* Center - Links */}
        <div className="flex gap-2 flex-wrap">
          {pagesToShow.map((page) => (
            <Link
              key={page.path}
              href={page.path}
              className={`px-3 py-1 rounded text-sm transition-colors ${
                pathname === page.path
                  ? "bg-white text-blue-600 font-medium"
                  : "bg-blue-500 text-white hover:bg-blue-400"
              }`}
            >
              {page.name}
            </Link>
          ))}
        </div>

        {/* Right - user + logout */}
        <div className="flex items-center gap-3">
          <span className="text-xs hidden md:inline">
            {(userEmail || "").split("@")[0]} {/* domain-agnostic */}
          </span>
          <button
            onClick={handleLogout}
            className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
