-- NEXUS 26 labs stage 2: three more network labs (static routing, traceroute, DNS).
-- Only widens the lists of lab names that progress rows and lessons may use.

alter table learning.sim_lab_progress drop constraint sim_lab_progress_lab_check;
alter table learning.sim_lab_progress add constraint sim_lab_progress_lab_check
  check (lab in ('first-network', 'mac-learning', 'default-gateway', 'static-routes', 'traceroute-loop', 'dns-lookup'));

alter table learning.lessons drop constraint lessons_lab_check;
alter table learning.lessons add constraint lessons_lab_check
  check (lab in ('subnetting', 'first-network', 'mac-learning', 'default-gateway', 'static-routes', 'traceroute-loop', 'dns-lookup'));
