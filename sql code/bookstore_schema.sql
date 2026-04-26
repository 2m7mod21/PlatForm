-- =============================================
-- BOOKS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  author TEXT DEFAULT 'أحمد سمارة',
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_price NUMERIC(10,2),
  grade_level TEXT NOT NULL DEFAULT 'الثالث الثانوي',
  subject TEXT NOT NULL DEFAULT 'كيمياء',
  cover_image_url TEXT,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'out_of_stock')),
  total_sold INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;

-- Everyone can read published books
CREATE POLICY "Anyone can view published books"
  ON public.books FOR SELECT
  USING (status = 'published' OR is_available = true);

-- Only admins can manage books
CREATE POLICY "Admins can manage books"
  ON public.books FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_books_grade ON public.books(grade_level);
CREATE INDEX IF NOT EXISTS idx_books_subject ON public.books(subject);
CREATE INDEX IF NOT EXISTS idx_books_status ON public.books(status);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_books_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER books_updated_at
  BEFORE UPDATE ON public.books
  FOR EACH ROW
  EXECUTE FUNCTION update_books_updated_at();

-- =============================================
-- BOOK ORDERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS public.book_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  total_price NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  student_name TEXT,
  student_phone TEXT,
  shipping_address TEXT,
  notes TEXT,
  confirmed_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.book_orders ENABLE ROW LEVEL SECURITY;

-- Students can view their own orders
CREATE POLICY "Students can view own orders"
  ON public.book_orders FOR SELECT
  USING (student_id = auth.uid());

-- Students can create orders
CREATE POLICY "Students can create orders"
  ON public.book_orders FOR INSERT
  WITH CHECK (student_id = auth.uid());

-- Admins can manage all orders
CREATE POLICY "Admins can manage all orders"
  ON public.book_orders FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Indexes
CREATE INDEX IF NOT EXISTS idx_book_orders_student ON public.book_orders(student_id);
CREATE INDEX IF NOT EXISTS idx_book_orders_book ON public.book_orders(book_id);
CREATE INDEX IF NOT EXISTS idx_book_orders_status ON public.book_orders(status);

-- Auto-update updated_at
CREATE TRIGGER book_orders_updated_at
  BEFORE UPDATE ON public.book_orders
  FOR EACH ROW
  EXECUTE FUNCTION update_books_updated_at();

-- When an order is confirmed, decrement stock and increment sold count
CREATE OR REPLACE FUNCTION handle_book_order_confirmed()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'confirmed' AND OLD.status = 'pending' THEN
    UPDATE public.books
    SET
      stock_quantity = stock_quantity - NEW.quantity,
      total_sold = total_sold + NEW.quantity,
      is_available = CASE WHEN stock_quantity - NEW.quantity <= 0 THEN false ELSE true END,
      status = CASE WHEN stock_quantity - NEW.quantity <= 0 THEN 'out_of_stock' ELSE status END
    WHERE id = NEW.book_id;
    
    NEW.confirmed_at = now();
  END IF;

  IF NEW.status = 'shipped' AND OLD.status = 'confirmed' THEN
    NEW.shipped_at = now();
  END IF;

  IF NEW.status = 'delivered' AND OLD.status = 'shipped' THEN
    NEW.delivered_at = now();
  END IF;

  IF NEW.status = 'cancelled' AND OLD.status = 'pending' THEN
    NEW.cancelled_at = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_book_order_status_change
  BEFORE UPDATE ON public.book_orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION handle_book_order_confirmed();

-- Insert sample books
INSERT INTO public.books (title, description, author, price, grade_level, subject, stock_quantity, cover_image_url) VALUES
('مذكرة الكيمياء العضوية - الباب الأول', 'مذكرة شاملة للكيمياء العضوية تتضمن شرح مبسط وتمارين محلولة', 'أحمد سمارة', 150, 'الثالث الثانوي', 'كيمياء', 100, ''),
('مذكرة الكيمياء الكهربية', 'شرح مفصل للكيمياء الكهربية مع أسئلة الامتحانات السابقة', 'أحمد سمارة', 120, 'الثالث الثانوي', 'كيمياء', 80, ''),
('مراجعة نهائية - كيمياء 3 ثانوي', 'ملخص شامل لمنهج الكيمياء كامل مع حل مكثف', 'أحمد سمارة', 200, 'الثالث الثانوي', 'كيمياء', 50, '');
