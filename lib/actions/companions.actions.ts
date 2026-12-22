"use server"

import { auth } from "@clerk/nextjs/server"
import { createSupabaseClient } from "../supabase";


export const createCompanion = async (formData : CreateCompanion) => {
    const {userId : author} = await auth();
    const supabase = await createSupabaseClient();

    const {data, error} = await supabase.from("companions").insert({...formData, author}).select()

    if(error || !data) throw new Error(error?.message || "Failed to create a companion")

    return data[0];
}

export const getAllCompanions = async ({limit = 10, page = 1, subject, topic,}: GetAllCompanions ) => {
    const supabase =  createSupabaseClient();

    let query = supabase.from("companions").select();

    if(subject && topic){
        query = query.ilike("subject", `%${subject}%`).or(`topic.ilike.%${topic}%,name.ilike.%${topic}%`)
    }else if(subject){
        query = query.ilike("subject", `%${subject}%`)
    }else if(topic){
        query = query.or(`topic.ilike.%${topic}%,name.ilike.%${topic}%`)
    }

    query = query.range((page-1) * limit, page * limit - 1);

    try {
        const {data : companions, error} = await query;

        if(error) {
            console.error("getAllCompanions failed:", error.message);
            return [];
        }

        return companions ?? [];
    } catch (err) {
        // e.g. database unreachable (paused Supabase project) — render empty state instead of crashing
        console.error("getAllCompanions failed:", err);
        return [];
    }
}

export const getCompanion = async (id : string)=> {
    const supabase = createSupabaseClient();

    try {
        const {data, error} = await supabase.from("companions").select().eq("id",id);
        if(error) console.error("getCompanion failed:", error.message)

        return data && data.length > 0 ? data[0] : null;
    } catch (err) {
        console.error("getCompanion failed:", err);
        return null;
    }
}

export const addToSessionHistory = async (companionId : string) => {
    const {userId} = await auth();
    const supabase = createSupabaseClient();

    const {data, error } = await supabase.from("session_history").insert({
        companion_id : companionId,
        user_id : userId,
    })

    if(error) throw new Error(error?.message || "Failed to add to session history");

    return data;
}

export const getRecentSessions = async (limit=10)=> {
    const supabase = createSupabaseClient();

    try {
        const {data, error} = await  supabase.from("session_history")
        .select(`companion_id (*)`)
        .order("created_at", {ascending : false})
        .limit(limit);

        if(error) {
            console.error("getRecentSessions failed:", error.message);
            return [];
        }

        return (data ?? []).map((companions) => companions);
    } catch (err) {
        console.error("getRecentSessions failed:", err);
        return [];
    }
}
export const getUserSessions = async (userId:string ,limit=10)=> {
    const supabase = createSupabaseClient();

    try {
        const {data, error} = await  supabase.from("session_history")
        .select(`companion_id (*)`)
        .order("created_at", {ascending : false})
        .eq("user_id", userId)
        .limit(limit);

        if(error) {
            console.error("getUserSessions failed:", error.message);
            return [];
        }

        return (data ?? []).map(({ companion_id }) => companion_id);
    } catch (err) {
        console.error("getUserSessions failed:", err);
        return [];
    }
}


export const getUserCompanions = async (userId:string)=> {
    const supabase = createSupabaseClient();

    try {
        const {data, error} = await  supabase.from("companions")
        .select()
        .eq("author", userId)

        if(error) {
            console.error("getUserCompanions failed:", error.message);
            return [];
        }

        return data ?? [];
    } catch (err) {
        console.error("getUserCompanions failed:", err);
        return [];
    }
}

export const newCompanionPermission = async () => {
    const {userId, has} = await auth();
    const supabase = createSupabaseClient();

    let limit = 0;

    if(has({plan: "pro"})) {
        return true;
    }else if(has({feature : "3_active_companions"})){
        limit = 3;
    }else if(has({feature : "10_active_companions"})){
        limit = 10;
    }

    const {data, error} = await supabase.from("companions").select("id",{count : "exact"}).eq('author', userId);

    if(error) throw new Error(error.message);

    const companionCount = data.length;

    if(companionCount >= limit){
        return false;
    }else {
        return true
    }
}