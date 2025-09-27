"use client";
import { useState, useEffect } from "react";
import PageLayout from "@/components/PageLayout";
import { supabase } from "@/lib/supabase-browser";

export default function ProcessesForm({ title, processId }) {
  const [jobs, setJobs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);

  const fetchJobs = async () => {
    const { data, error } = await supabase
      .from("job_processes")
      .select("*")
      .eq("process_id", processId);

    if (error) {
      console.error("Error fetching jobs:", error);
    } else {
      setJobs(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchJobs();

    const channel = supabase
      .channel("job_processes_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "job_processes" },
        (payload) => {
          console.log("Realtime change received:", payload);
          fetchJobs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [processId]);

  // DATABASE UPDATE FIX - Only update UI after successful DB update
  const handleStatusChange = async (job) => {
    if (updating === job.id) {
      return;
    }
    
    console.log("🔄 Starting database update for job:", job);
    console.log("📋 Job ID:", job.job_id, "Primary ID:", job.id, "Process ID:", processId);
    
    setUpdating(job.id);
    
    try {
      // Method 1: Update using primary key with explicit logging
      console.log("🎯 Attempting primary key update...");
      const { data: data1, error: error1, status, statusText } = await supabase
        .from("job_processes")
        .update({ status: "completed" })
        .eq("id", job.id)
        .select(); // Add select to get response data
      
      console.log("📊 Primary key response:", { data: data1, error: error1, status, statusText });
      
      if (error1) {
        console.log("❌ Primary key failed, trying composite key...");
        
        // Method 2: Update using composite key
        const { data: data2, error: error2 } = await supabase
          .from("job_processes")
          .update({ status: "completed" })
          .eq("job_id", job.job_id)
          .eq("process_id", processId)
          .select();
        
        console.log("📊 Composite key response:", { data: data2, error: error2 });
        
        if (error2) {
          console.log("❌ Composite key also failed, trying alternative approach...");
          
          // Method 3: Direct SQL-like approach
          const { data: data3, error: error3 } = await supabase
            .from("job_processes")
            .update({ status: "completed" })
            .match({ job_id: job.job_id, process_id: processId })
            .select();
          
          console.log("📊 Match method response:", { data: data3, error: error3 });
          
          if (error3) {
            console.error("💥 All update methods failed:", error3);
            alert(`❌ Database update failed: ${error3.message}`);
            return;
          } else {
            console.log("✅ Match method succeeded!");
            // Only update UI after successful DB update
            setJobs(prevJobs => prevJobs.map(j => 
              j.id === job.id ? { ...j, status: "completed" } : j
            ));
          }
        } else {
          console.log("✅ Composite key succeeded!");
          // Only update UI after successful DB update
          setJobs(prevJobs => prevJobs.map(j => 
            j.id === job.id ? { ...j, status: "completed" } : j
          ));
        }
      } else {
        console.log("✅ Primary key succeeded!");
        // Only update UI after successful DB update
        setJobs(prevJobs => prevJobs.map(j => 
          j.id === job.id ? { ...j, status: "completed" } : j
        ));
      }
      
      // Force refetch after 1 second to ensure consistency
      setTimeout(() => {
        console.log("🔄 Force refreshing data...");
        fetchJobs();
      }, 1000);
      
    } catch (err) {
      console.error("💣 Unexpected error:", err);
      alert(`💣 Update error: ${err.message}`);
    } finally {
      setUpdating(null);
    }
  };

  const filteredJobs = filter === "all" 
    ? jobs 
    : jobs.filter((j) => j.status?.toLowerCase() === filter);

  if (loading) {
    return <p className="p-4">Loading jobs...</p>;
  }

  return (
    <PageLayout title={title}>
      <div className="p-6">
        {/* Tabs */}
        <div className="flex gap-4 mb-6">
          {["pending", "completed", "all"].map((tab) => (
            <button
              key={tab}
              className={`px-5 py-2 rounded-full font-medium transition ${
                filter === tab
                  ? "bg-blue-500 text-white"
                  : "bg-blue-100 text-black hover:bg-blue-200"
              }`}
              onClick={() => setFilter(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-4 font-semibold rounded-xl text-black bg-blue-100 p-3">
            <p>Job ID</p>
            <p>Sub Job</p>
            <p>Status</p>
            <p>Action</p>
          </div>

          {/* Data Rows */}
          {filteredJobs.length === 0 ? (
            <p className="p-4 text-black">No jobs found.</p>
          ) : (
            filteredJobs.map((job) => (
              <div
                key={job.id}
                className="grid grid-cols-4 items-center text-black p-3 hover:bg-gray-50 transition"
              >
                <p>{job.job_id}</p>
                <p>{job.sub_job_id}</p>
                <span
                  className={`px-3 py-1 text-sm rounded-full text-white text-center w-fit ${
                    job.status?.toLowerCase() === "completed"
                      ? "bg-green-500"
                      : "bg-red-500"
                  }`}
                >
                  {job.status
                    ? job.status.charAt(0).toUpperCase() + job.status.slice(1)
                    : "Unknown"}
                </span>

                {job.status?.toLowerCase() === "pending" ? (
                  <button
                    onClick={() => handleStatusChange(job)}
                    disabled={updating === job.id}
                    className={`px-4 py-1 text-sm rounded-lg transition ${
                      updating === job.id 
                        ? "bg-gray-400 cursor-not-allowed" 
                        : "bg-green-500 hover:bg-green-600"
                    } text-white`}
                  >
                    {updating === job.id ? "Updating..." : "Mark Completed"}
                  </button>
                ) : (
                  <button
                    disabled
                    className="px-4 py-1 text-sm bg-gray-300 text-white rounded-lg cursor-not-allowed"
                  >
                    Completed
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </PageLayout>
  );
}