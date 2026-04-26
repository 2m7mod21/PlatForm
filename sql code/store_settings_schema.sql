CREATE TABLE IF NOT EXISTS public.store_settings (
  id INT PRIMARY KEY DEFAULT 1,
  shipping_cost NUMERIC(10,2) DEFAULT 50,
  enabled_payment_methods JSONB DEFAULT '["cod", "wallet", "platform_wallet"]'::jsonb
);

INSERT INTO public.store_settings (id, shipping_cost, enabled_payment_methods) 
VALUES (1, 50, '["cod", "wallet", "platform_wallet"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Everyone can read
CREATE POLICY "Anyone can view store settings" 
  ON public.store_settings FOR SELECT 
  USING (true);

-- Admins can update
CREATE POLICY "Admins can update store settings" 
  ON public.store_settings FOR UPDATE 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );
