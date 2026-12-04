-- =============================================================================
-- UWindsor CPC: FAQ answers that give interview prep and ICPC a fair share.
--
-- Run in Supabase → SQL Editor. Safe to re-run, and it never overwrites your
-- edits: an answer is only changed if it still has the original sample wording,
-- and the new question is only added if no FAQ with that question exists yet.
-- Touches the faqs table only.
-- =============================================================================

update public.faqs
   set answer = 'For interviews, use whichever common language you know best: Python, Java and C++ are all fine. For contests, stick to C++, Python or Java: they''re the languages ICPC allows and the ones Kattis and Codeforces support best. Python is a great place to start, and many contest regulars move to C++ for speed.'
 where question = 'Which languages can I use?'
   and answer = 'C++, Python and Java. These are the languages ICPC allows, and the ones Kattis and Codeforces support best. Most competitive programmers end up using C++ for speed, but Python is a great place to start.';

update public.faqs
   set answer = 'UWindsor''s teams for the ICPC regional are chosen through a local contest run by the School of Computer Science. Do well there and you represent UWindsor at the regional, which is held right here on campus. Club practices and contests are good preparation, and we can help you find teammates and train in the weeks before.'
 where question = 'How do I get on an ICPC team?'
   and answer = 'Come to practice and club contests. Before the regional we help members form teams of three based on interest and skill, and we hold training sessions in the weeks before.';

insert into public.faqs (question, answer, sort_order)
select 'I only care about interview prep. Is that okay?', 'Yes. Contests are optional. Our practice nights cover the same problem-solving skills technical interviews test, and the LeetCode guide on the Resources page lists the patterns that come up most.', 3
 where not exists (select 1 from public.faqs where question = 'I only care about interview prep. Is that okay?');
