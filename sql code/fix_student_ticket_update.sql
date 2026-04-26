-- Fix: Allow students to DELETE their own tickets
-- This lets students fully close and remove their support tickets.

DROP POLICY IF EXISTS "Students can update own tickets" ON support_tickets;
DROP POLICY IF EXISTS "Students can delete own tickets" ON support_tickets;
CREATE POLICY "Students can delete own tickets" ON support_tickets 
  FOR DELETE 
  USING (auth.uid() = student_id);
