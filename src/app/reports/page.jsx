"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase-browser";
import PageLayout from "@/components/PageLayout";

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [filter, setFilter] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);
  const [jobDetails, setJobDetails] = useState(null);
  const [subJobs, setSubJobs] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Fetch reports from job_processes
  const fetchReports = async () => {
    const { data, error } = await supabase
      .from("job_processes")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Error fetching reports:", error);
      return;
    }

    const mapped = data.map((row) => ({
      jobId: row.job_id,
      subJobId: row.sub_job_id,
      process: row.process_id,
      status: row.status,
      updatedAt: row.updated_at
        ? new Date(row.updated_at).toLocaleString()
        : "N/A",
    }));

    setReports(mapped);
  };

  // Fetch job + subjob details
  const fetchDetails = async (jobId, subJobId) => {
    setLoadingDetails(true);
    setJobDetails(null);
    setSubJobs([]);

    try {
      // Job details
      const { data: job, error: jobError } = await supabase
        .from("job_cards")
        .select("*")
        .eq("job_id", jobId)
        .single();

      if (jobError) console.error("Error fetching job details:", jobError);
      setJobDetails(job);

      // Sub jobs details
      const { data: subJobsData, error: subError } = await supabase
        .from("sub_job_cards")
        .select("*")
        .eq("job_id", jobId);

      if (subError) console.error("Error fetching sub jobs:", subError);
      setSubJobs(subJobsData || []);
    } catch (err) {
      console.error("Unexpected error:", err);
    }

    setLoadingDetails(false);
  };

  // Initial fetch + realtime subscription
  useEffect(() => {
    fetchReports();

    const channel = supabase
      .channel("reports-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "job_processes" },
        () => {
          fetchReports();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredReports =
    filter === "all"
      ? reports
      : reports.filter((r) => r.status?.toLowerCase() === filter);

  return (
    <PageLayout title="Reports">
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

        {/* Table Style Layout */}
        <div className="bg-white overflow-hidden">
          {/* Header Row */}
          <div className="grid grid-cols-5 font-semibold rounded-xl text-black bg-blue-100 p-3">
            <p>Job ID</p>
            <p>Sub Job</p>
            <p>Process</p>
            <p>Status</p>
            <p>Action</p>
          </div>

          {/* Data Rows */}
          {filteredReports.length === 0 ? (
            <p className="p-4 text-black">No reports found.</p>
          ) : (
            filteredReports.map((r, idx) => (
              <div
                key={idx}
                className="grid grid-cols-5 items-center text-black p-3 hover:bg-gray-50 transition"
              >
                <p>{r.jobId}</p>
                <p>{r.subJobId}</p>
                <p>{r.process}</p>
                <span
                  className={`px-3 py-1 text-sm rounded-full text-white text-center w-fit ${
                    r.status?.toLowerCase() === "completed"
                      ? "bg-green-500"
                      : "bg-red-500"
                  }`}
                >
                  {r.status}
                </span>
                <button
                  onClick={() => {
                    setSelectedReport(r);
                    fetchDetails(r.jobId, r.subJobId);
                  }}
                  className="px-4 py-1 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  View Details
                </button>
              </div>
            ))
          )}
        </div>

        {/* Details Modal */}
        {selectedReport && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-3xl p-6 relative">
              {/* Close Button */}
              <button
                onClick={() => {
                  setSelectedReport(null);
                  setJobDetails(null);
                  setSubJobs([]);
                }}
                className="absolute top-3 right-3 text-black hover:text-blue-500 text-xl"
              >
                ×
              </button>

              {loadingDetails ? (
                <p className="text-center py-6 text-black">Loading details...</p>
              ) : (
                <>
                  {/* Job Details */}
                  {jobDetails && (
                    <div>
                      <h2 className="text-xl font-bold text-blue-500 mb-4">
                        Job #{jobDetails.job_id} - {jobDetails.customer_name}
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-black">
                        <p>
                          <span className="font-medium">Customer:</span>{" "}
                          {jobDetails.customer_name}
                        </p>
                        <p>
                          <span className="font-medium">Start Date:</span>{" "}
                          {jobDetails.start_date}
                        </p>
                        <p>
                          <span className="font-medium">Required Date:</span>{" "}
                          {jobDetails.required_date}
                        </p>
                        <p>
                          <span className="font-medium">Created By:</span>{" "}
                          {jobDetails.created_by}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Sub Jobs */}
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold text-blue-500 mb-2">
                      Sub Jobs
                    </h3>
                    {subJobs.length === 0 ? (
                      <p className="text-gray-500">No sub jobs found.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border border-gray-200 text-sm text-black">
                          <thead className="bg-blue-100">
                            <tr>
                              <th className="p-2 border">Sub Job ID</th>
                              <th className="p-2 border">Color</th>
                              <th className="p-2 border">Card Size</th>
                              <th className="p-2 border">Card Qty</th>
                              <th className="p-2 border">Item Qty</th>
                              <th className="p-2 border">Description</th>
                            </tr>
                          </thead>
                          <tbody>
                            {subJobs.map((s, i) => (
                              <tr key={i} className="text-center">
                                <td className="p-2 border">{s.sub_job_id}</td>
                                <td className="p-2 border">{s.color}</td>
                                <td className="p-2 border">{s.card_size}</td>
                                <td className="p-2 border">
                                  {s.card_quantity}
                                </td>
                                <td className="p-2 border">
                                  {s.item_quantity}
                                </td>
                                <td className="p-2 border">{s.description}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => {
                    setSelectedReport(null);
                    setJobDetails(null);
                    setSubJobs([]);
                  }}
                  className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}