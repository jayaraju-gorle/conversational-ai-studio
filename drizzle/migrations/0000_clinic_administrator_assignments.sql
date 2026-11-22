CREATE TABLE public.clinic_admins (
 clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (clinic_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.clinic_admins TO authenticated;
GRANT ALL ON public.clinic_admins TO service_role;
ALTER TABLE public.clinic_admins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "site admins manage clinic assignments" ON public.clinic_admins FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "users read own clinic assignments" ON public.clinic_admins FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE FUNCTION public.can_manage_clinic(_clinic_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND (public.has_role(auth.uid(),'admin') OR EXISTS (SELECT 1 FROM public.clinic_admins WHERE clinic_id=_clinic_id AND user_id=auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.can_manage_clinic(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_clinic(uuid) TO authenticated, service_role;
CREATE FUNCTION public.can_manage_clinic_library(_record_id uuid, _kind text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (SELECT 1 FROM public.clinics c WHERE ((_kind='scenario' AND c.scenario_id=_record_id) OR (_kind='knowledge' AND c.kb_id=_record_id)) AND public.can_manage_clinic(c.id))
$$;
REVOKE ALL ON FUNCTION public.can_manage_clinic_library(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_clinic_library(uuid,text) TO authenticated, service_role;
CREATE POLICY "site admins manage all clinics" ON public.clinics FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "assigned admins read clinics" ON public.clinics FOR SELECT TO authenticated USING (public.can_manage_clinic(id));
CREATE POLICY "assigned admins update clinics" ON public.clinics FOR UPDATE TO authenticated USING (public.can_manage_clinic(id)) WITH CHECK (public.can_manage_clinic(id));
CREATE POLICY "clinic admins manage assigned requests" ON public.clinic_appointment_requests FOR ALL TO authenticated USING (public.can_manage_clinic(clinic_id)) WITH CHECK (public.can_manage_clinic(clinic_id));
DROP POLICY "business scenarios require admin" ON public.custom_scenarios;
CREATE POLICY "business scenarios require access" ON public.custom_scenarios AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.is_business_library_record(id,'scenario') OR public.can_manage_clinic_library(id,'scenario')) WITH CHECK (NOT public.is_business_library_record(id,'scenario') OR public.can_manage_clinic_library(id,'scenario'));
CREATE POLICY "clinic admins read linked scenarios" ON public.custom_scenarios FOR SELECT TO authenticated USING (public.can_manage_clinic_library(id,'scenario'));
CREATE POLICY "clinic admins update linked scenarios" ON public.custom_scenarios FOR UPDATE TO authenticated USING (public.can_manage_clinic_library(id,'scenario')) WITH CHECK (public.can_manage_clinic_library(id,'scenario'));
DROP POLICY "business knowledge requires admin" ON public.knowledge_bases;
CREATE POLICY "business knowledge requires access" ON public.knowledge_bases AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.is_business_library_record(id,'knowledge') OR public.can_manage_clinic_library(id,'knowledge')) WITH CHECK (NOT public.is_business_library_record(id,'knowledge') OR public.can_manage_clinic_library(id,'knowledge'));
CREATE POLICY "clinic admins read linked knowledge" ON public.knowledge_bases FOR SELECT TO authenticated USING (public.can_manage_clinic_library(id,'knowledge'));
CREATE POLICY "clinic admins update linked knowledge" ON public.knowledge_bases FOR UPDATE TO authenticated USING (public.can_manage_clinic_library(id,'knowledge')) WITH CHECK (public.can_manage_clinic_library(id,'knowledge'));
CREATE FUNCTION public.protect_clinic_access_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN
  IF TG_TABLE_NAME='clinics' THEN
   IF NEW.id IS DISTINCT FROM OLD.id OR NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.portal_token IS DISTINCT FROM OLD.portal_token OR NEW.kb_id IS DISTINCT FROM OLD.kb_id OR NEW.scenario_id IS DISTINCT FROM OLD.scenario_id THEN RAISE EXCEPTION 'Clinic ownership and access links cannot be changed'; END IF;
  ELSE
   IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Library ownership cannot be changed'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_clinic_access_fields BEFORE UPDATE ON public.clinics FOR EACH ROW EXECUTE FUNCTION public.protect_clinic_access_fields();
CREATE TRIGGER protect_scenario_ownership BEFORE UPDATE ON public.custom_scenarios FOR EACH ROW EXECUTE FUNCTION public.protect_clinic_access_fields();
CREATE TRIGGER protect_knowledge_ownership BEFORE UPDATE ON public.knowledge_bases FOR EACH ROW EXECUTE FUNCTION public.protect_clinic_access_fields();
CREATE FUNCTION public.assign_clinic_admin(_clinic_id uuid, _email text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target_user uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only site administrators can assign clinic access'; END IF;
 SELECT id INTO target_user FROM auth.users WHERE lower(email)=lower(trim(_email)) AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL;
 IF target_user IS NULL THEN RAISE EXCEPTION 'This person must sign up and confirm their email first'; END IF;
 INSERT INTO public.clinic_admins(clinic_id,user_id) VALUES (_clinic_id,target_user) ON CONFLICT DO NOTHING;
 RETURN target_user;
END $$;
REVOKE ALL ON FUNCTION public.assign_clinic_admin(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_clinic_admin(uuid,text) TO authenticated;
CREATE FUNCTION public.list_clinic_admins(_clinic_id uuid) RETURNS TABLE(user_id uuid,email text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only site administrators can view assignments'; END IF;
 RETURN QUERY SELECT a.user_id,u.email::text FROM public.clinic_admins a JOIN auth.users u ON u.id=a.user_id WHERE a.clinic_id=_clinic_id ORDER BY u.email;
END $$;
REVOKE ALL ON FUNCTION public.list_clinic_admins(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_clinic_admins(uuid) TO authenticated;
CREATE FUNCTION public.remove_clinic_admin(_clinic_id uuid,_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only site administrators can remove clinic access'; END IF;
 DELETE FROM public.clinic_admins WHERE clinic_id=_clinic_id AND user_id=_user_id;
END $$;
REVOKE ALL ON FUNCTION public.remove_clinic_admin(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_clinic_admin(uuid,uuid) TO authenticated;