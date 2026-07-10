
-- =========================================================
-- SHOPKEEPERS (id = auth.users.id)
-- =========================================================
CREATE TABLE public.shopkeepers (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_name text NOT NULL DEFAULT 'My Shop',
  tagline text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone_primary text NOT NULL DEFAULT '',
  phone_secondary text NOT NULL DEFAULT '',
  shop_no text NOT NULL DEFAULT '',
  footer_text text NOT NULL DEFAULT 'Goods once sold will not be taken back or exchange. Subject to Mumbai jurisdiction.',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopkeepers TO authenticated;
GRANT ALL ON public.shopkeepers TO service_role;
ALTER TABLE public.shopkeepers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own shop select" ON public.shopkeepers FOR SELECT USING (auth.uid() = id);
CREATE POLICY "own shop update" ON public.shopkeepers FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "own shop insert" ON public.shopkeepers FOR INSERT WITH CHECK (auth.uid() = id);

-- =========================================================
-- PARTICULARS
-- =========================================================
CREATE TABLE public.particulars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopkeeper_id uuid NOT NULL REFERENCES public.shopkeepers(id) ON DELETE CASCADE,
  code text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shopkeeper_id, code)
);
CREATE INDEX ON public.particulars(shopkeeper_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.particulars TO authenticated;
GRANT ALL ON public.particulars TO service_role;
ALTER TABLE public.particulars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own particulars all" ON public.particulars FOR ALL
  USING (auth.uid() = shopkeeper_id) WITH CHECK (auth.uid() = shopkeeper_id);

-- =========================================================
-- CUSTOMERS
-- =========================================================
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopkeeper_id uuid NOT NULL REFERENCES public.shopkeepers(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  balance_due numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.customers(shopkeeper_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own customers all" ON public.customers FOR ALL
  USING (auth.uid() = shopkeeper_id) WITH CHECK (auth.uid() = shopkeeper_id);

-- =========================================================
-- BILLS
-- =========================================================
CREATE TABLE public.bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopkeeper_id uuid NOT NULL REFERENCES public.shopkeepers(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  bill_number integer NOT NULL,
  bill_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  advance_paid numeric(14,2) NOT NULL DEFAULT 0,
  previous_balance numeric(14,2) NOT NULL DEFAULT 0,
  new_balance numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'credit',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shopkeeper_id, bill_number)
);
CREATE INDEX ON public.bills(shopkeeper_id, bill_date DESC);
CREATE INDEX ON public.bills(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bills TO authenticated;
GRANT ALL ON public.bills TO service_role;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bills all" ON public.bills FOR ALL
  USING (auth.uid() = shopkeeper_id) WITH CHECK (auth.uid() = shopkeeper_id);

-- =========================================================
-- BILL ITEMS
-- =========================================================
CREATE TABLE public.bill_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id uuid NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  shopkeeper_id uuid NOT NULL REFERENCES public.shopkeepers(id) ON DELETE CASCADE,
  particular_id uuid REFERENCES public.particulars(id) ON DELETE SET NULL,
  particular_code_snapshot text NOT NULL,
  quantity numeric(14,3) NOT NULL,
  rate numeric(14,2) NOT NULL,
  amount numeric(14,2) NOT NULL,
  sr_no integer NOT NULL
);
CREATE INDEX ON public.bill_items(bill_id);
CREATE INDEX ON public.bill_items(shopkeeper_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bill_items TO authenticated;
GRANT ALL ON public.bill_items TO service_role;
ALTER TABLE public.bill_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bill_items all" ON public.bill_items FOR ALL
  USING (auth.uid() = shopkeeper_id) WITH CHECK (auth.uid() = shopkeeper_id);

-- =========================================================
-- PAYMENTS
-- =========================================================
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopkeeper_id uuid NOT NULL REFERENCES public.shopkeepers(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  bill_id uuid REFERENCES public.bills(id) ON DELETE SET NULL,
  amount numeric(14,2) NOT NULL,
  note text NOT NULL DEFAULT '',
  paid_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.payments(shopkeeper_id, paid_at DESC);
CREATE INDEX ON public.payments(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own payments all" ON public.payments FOR ALL
  USING (auth.uid() = shopkeeper_id) WITH CHECK (auth.uid() = shopkeeper_id);

-- =========================================================
-- TRIGGER: auto-provision shopkeeper + starter particulars on signup
-- =========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  starter text[] := ARRAY['3V','2V','XL V','L V','9XL R','2XL R','XL R','L R','Delhi'];
  code text;
BEGIN
  INSERT INTO public.shopkeepers (id, shop_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'shop_name', 'My Shop'))
  ON CONFLICT (id) DO NOTHING;

  FOREACH code IN ARRAY starter LOOP
    INSERT INTO public.particulars (shopkeeper_id, code)
    VALUES (NEW.id, code)
    ON CONFLICT DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================================
-- TRIGGER: auto-increment bill_number per shopkeeper
-- =========================================================
CREATE OR REPLACE FUNCTION public.assign_bill_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.bill_number IS NULL OR NEW.bill_number = 0 THEN
    SELECT COALESCE(MAX(bill_number), 0) + 1
      INTO NEW.bill_number
      FROM public.bills
      WHERE shopkeeper_id = NEW.shopkeeper_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER assign_bill_number_trg
  BEFORE INSERT ON public.bills
  FOR EACH ROW EXECUTE FUNCTION public.assign_bill_number();

-- =========================================================
-- TRIGGERS: keep customer balance in sync
-- =========================================================
CREATE OR REPLACE FUNCTION public.after_bill_insert_update_balance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.customers
    SET balance_due = NEW.new_balance
    WHERE id = NEW.customer_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER after_bill_insert_update_balance_trg
  AFTER INSERT ON public.bills
  FOR EACH ROW EXECUTE FUNCTION public.after_bill_insert_update_balance();

CREATE OR REPLACE FUNCTION public.after_payment_insert_update_balance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.customers
    SET balance_due = GREATEST(0, balance_due - NEW.amount)
    WHERE id = NEW.customer_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER after_payment_insert_update_balance_trg
  AFTER INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.after_payment_insert_update_balance();
