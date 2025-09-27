import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-server';

export async function POST(request) {
  try {
    const body = await request.json();

    // 0. Get current user
    const userUID = body.user_uid;
    if (!userUID) {
      return NextResponse.json({ error: 'User UID not provided' }, { status: 400 });
    }
    console.log('Current user UID:', userUID);

    // Fetch employee_code from profiles
const { data: userData, error: userDataError } = await supabase
.from('profiles')
.select('employee_code')
.eq('id', userUID)
.single();

if (userDataError || !userData) {
return NextResponse.json({ error: 'User not found in profiles' }, { status: 400 });
}

const employeeCode = userData.employee_code;


    // 1. Insert into job_cards
    const { data: jobData, error: jobError } = await supabase
      .from('job_cards')
      .insert({
        job_id: body.job_id,
        customer_name: body.customer_name,
        start_date: body.start_date,
        required_date: body.required_date,
        created_by: userUID,
      })
      .select()
      .single();

    if (jobError) return NextResponse.json({ error: jobError.message }, { status: 500 });

    // 2. No sub jobs
    if (!body.sub_jobs || body.sub_jobs.length === 0) {
      return NextResponse.json(
        { message: 'Job card created successfully (no sub jobs)', job_id: jobData.job_id, job_code: jobData.job_code },
        { status: 201 }
      );
    }

    // 3. Insert sub_job_cards
    const subJobsToInsert = body.sub_jobs.map(sub => ({
      sub_job_id: sub.sub_job_id,
      job_id: jobData.job_id,
      job_code: jobData.job_code,
      description: sub.description,
      color: sub.color,
      card_size: sub.card_size,
      card_quantity: sub.card_quantity,
      item_quantity: sub.item_quantity,
    }));

    const { data: subJobData, error: subJobError } = await supabase
      .from('sub_job_cards')
      .insert(subJobsToInsert)
      .select();

    if (subJobError) return NextResponse.json({ error: subJobError.message }, { status: 500 });

    // 4. Process selected tasks and assign to current user
    const jobProcesses = [];

    for (const subJob of body.sub_jobs) {
      if (subJob.processes) {
        const selectedProcesses = Object.entries(subJob.processes)
          .filter(([_, isSelected]) => isSelected)
          .map(([processName]) => processName);

        if (selectedProcesses.length > 0) {
          const { data: processesData, error: processesError } = await supabase
            .from('processes')
            .select('process_id, process_name')
            .in('process_name', selectedProcesses);

          if (processesError) continue;

          const insertedSubJob = subJobData.find(sj => sj.sub_job_id === subJob.sub_job_id);
          if (insertedSubJob) {
            for (const process of processesData) {
              jobProcesses.push({
                sub_job_id: insertedSubJob.sub_job_id,
                job_id: jobData.job_id,
                process_id: process.process_id,
                status: 'pending',
                assigned_to: userUID, // ✅ Assigned to current user
                employee_code: employeeCode,
              });
            }
          }
        }
      }
    }

    // 5. Insert job_processes
    if (jobProcesses.length > 0) {
      const { error: jobProcessError } = await supabase
        .from('job_processes')
        .insert(jobProcesses);

      if (jobProcessError) return NextResponse.json({ error: jobProcessError.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        message: 'Job card created successfully',
        job_id: jobData.job_id,
        job_code: jobData.job_code,
        sub_jobs_count: subJobData.length,
        processes_count: jobProcesses.length,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
