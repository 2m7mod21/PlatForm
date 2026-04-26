CREATE OR REPLACE FUNCTION increment_coupon_usage(p_code TEXT)
RETURNS VOID AS $$
BEGIN
    UPDATE public.coupons 
    SET used_count = COALESCE(used_count, 0) + 1 
    WHERE code = p_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
