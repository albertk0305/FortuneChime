-- 날짜별, 종류별로 뽑힌 수를 셀 때 쓴다.
CREATE INDEX draws_date ON draws (draw_date, category);
