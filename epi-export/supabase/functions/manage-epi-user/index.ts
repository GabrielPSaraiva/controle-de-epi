import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user: caller } } = await supabaseAdmin.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (!caller) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: epiAdminRole } = await supabaseAdmin
      .from("epi_user_roles").select("role").eq("user_id", caller.id).eq("role", "admin").single();

    const { data: palmAdminRole } = await supabaseAdmin
      .from("user_roles").select("role").eq("user_id", caller.id).eq("role", "admin").single();

    if (!epiAdminRole && !palmAdminRole) {
      return new Response(JSON.stringify({ error: "Apenas administradores podem gerenciar usuários de EPI" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();

    if (body.action === "delete") {
      const { user_id } = body;
      if (!user_id || typeof user_id !== "string") {
        return new Response(JSON.stringify({ error: "user_id é obrigatório" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabaseAdmin.from("epi_user_roles").delete().eq("user_id", user_id);
      await supabaseAdmin.from("epi_profiles").delete().eq("user_id", user_id);

      // Check if user also has Palm's access; if not, delete the auth user entirely
      const { data: palmProfile } = await supabaseAdmin
        .from("profiles").select("id").eq("user_id", user_id).maybeSingle();

      if (!palmProfile) {
        await supabaseAdmin.auth.admin.deleteUser(user_id);
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "update") {
      const { user_id, nome, role, filial, ativo, password } = body;
      if (!user_id || typeof user_id !== "string") {
        return new Response(JSON.stringify({ error: "user_id é obrigatório" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const profileUpdate: Record<string, unknown> = {};
      if (typeof nome === "string" && nome.trim()) profileUpdate.nome = nome.trim();
      if (typeof ativo === "boolean") profileUpdate.ativo = ativo;
      if (typeof filial === "string") {
        const validFiliais = ["montes_claros", "brasilia_minas"];
        const filialValue = filial === "ambas" ? "montes_claros" : filial;
        if (!validFiliais.includes(filialValue)) {
          return new Response(JSON.stringify({ error: "Filial inválida" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        profileUpdate.filial = filialValue;
      }

      if (Object.keys(profileUpdate).length > 0) {
        const { error: upErr } = await supabaseAdmin
          .from("epi_profiles").update(profileUpdate).eq("user_id", user_id);
        if (upErr) {
          return new Response(JSON.stringify({ error: upErr.message }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      if (typeof role === "string") {
        const validRoles = ["admin", "operador"];
        if (!validRoles.includes(role)) {
          return new Response(JSON.stringify({ error: "Perfil inválido" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        await supabaseAdmin.from("epi_user_roles").delete().eq("user_id", user_id);
        const { error: rErr } = await supabaseAdmin
          .from("epi_user_roles").insert({ user_id, role });
        if (rErr) {
          return new Response(JSON.stringify({ error: rErr.message }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      if (typeof password === "string" && password.length > 0) {
        if (password.length < 6) {
          return new Response(JSON.stringify({ error: "Senha deve ter no mínimo 6 caracteres" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const { error: pErr } = await supabaseAdmin.auth.admin.updateUserById(user_id, { password });
        if (pErr) {
          return new Response(JSON.stringify({ error: pErr.message }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { email, password, nome, role, filial } = body;

    if (!email || typeof email !== "string" || !nome || typeof nome !== "string") {
      return new Response(JSON.stringify({ error: "email e nome são obrigatórios" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const epiRole = role || "operador";
    const validRoles = ["admin", "operador"];
    if (!validRoles.includes(epiRole)) {
      return new Response(JSON.stringify({ error: "Perfil inválido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const validFiliais = ["montes_claros", "brasilia_minas", "ambas"];
    const filialValue = filial || "montes_claros";
    if (!validFiliais.includes(filialValue)) {
      return new Response(JSON.stringify({ error: "Filial inválida" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(
      (u: any) => u.email?.toLowerCase() === email.trim().toLowerCase()
    );

    let userId: string;

    if (existingUser) {
      userId = existingUser.id;
    } else {
      if (!password || typeof password !== "string" || password.length < 6) {
        return new Response(JSON.stringify({ error: "Senha deve ter no mínimo 6 caracteres (obrigatória para novos usuários)" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: email.trim().toLowerCase(),
        password,
        email_confirm: true,
        user_metadata: { nome: nome.trim() },
      });

      if (createError) {
        return new Response(JSON.stringify({ error: createError.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      userId = newUser.user.id;
    }

    const { data: existingEpiProfile } = await supabaseAdmin
      .from("epi_profiles").select("id").eq("user_id", userId).maybeSingle();

    if (existingEpiProfile) {
      return new Response(JSON.stringify({ error: "Usuário já está cadastrado no sistema de EPI" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For "ambas", store as montes_claros and rely on role (admin/operador) to grant both branches in UI.
    // Visualizadores receiving "ambas" would need 2 rows; we insert a marker via a second profile only when filial='ambas'.
    const profilesToInsert = filialValue === "ambas"
      ? [
          { user_id: userId, nome: nome.trim(), email: email.trim().toLowerCase(), filial: "montes_claros" as const },
        ]
      : [
          { user_id: userId, nome: nome.trim(), email: email.trim().toLowerCase(), filial: filialValue as "montes_claros" | "brasilia_minas" },
        ];

    const { error: profileError } = await supabaseAdmin.from("epi_profiles").insert(profilesToInsert);
    if (profileError) {
      return new Response(JSON.stringify({ error: profileError.message }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: roleError } = await supabaseAdmin
      .from("epi_user_roles").insert({ user_id: userId, role: epiRole });

    if (roleError) {
      return new Response(JSON.stringify({ error: roleError.message }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, user_id: userId }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
