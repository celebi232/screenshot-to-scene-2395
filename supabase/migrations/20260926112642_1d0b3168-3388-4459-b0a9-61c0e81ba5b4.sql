
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT,
  city TEXT,
  avatar_url TEXT,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.crops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🌱',
  growth_days INT NOT NULL,
  water_need TEXT NOT NULL,
  water_days_interval INT NOT NULL DEFAULT 3,
  fertilizer TEXT NOT NULL,
  fertilizer_days_interval INT NOT NULL DEFAULT 21,
  sun_need TEXT NOT NULL,
  temp_min INT NOT NULL,
  temp_max INT NOT NULL,
  care_notes TEXT NOT NULL,
  planting_months INT[] NOT NULL,
  area_per_plant_m2 NUMERIC NOT NULL,
  seed_grams_per_m2 NUMERIC NOT NULL,
  seed_saving TEXT NOT NULL,
  seed_savable BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.crops TO anon;
GRANT SELECT ON public.crops TO authenticated;
GRANT ALL ON public.crops TO service_role;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "crops_public_read" ON public.crops FOR SELECT USING (true);

CREATE TABLE public.plantings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  crop_id TEXT NOT NULL REFERENCES public.crops(id),
  planted_on DATE NOT NULL DEFAULT CURRENT_DATE,
  area_m2 NUMERIC NOT NULL DEFAULT 1,
  notes TEXT,
  harvested BOOLEAN NOT NULL DEFAULT false,
  last_watered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plantings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plantings TO authenticated;
GRANT ALL ON public.plantings TO service_role;
ALTER TABLE public.plantings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plantings_public_read" ON public.plantings FOR SELECT USING (true);
CREATE POLICY "plantings_write_own" ON public.plantings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.care_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  planting_id UUID REFERENCES public.plantings(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  task_type TEXT NOT NULL DEFAULT 'bakim',
  due_date DATE NOT NULL DEFAULT CURRENT_DATE,
  done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_tasks TO authenticated;
GRANT ALL ON public.care_tasks TO service_role;
ALTER TABLE public.care_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "care_tasks_own" ON public.care_tasks FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  image_path TEXT NOT NULL,
  caption TEXT,
  crop_id TEXT REFERENCES public.crops(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;
GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "posts_public_read" ON public.posts FOR SELECT USING (true);
CREATE POLICY "posts_write_own" ON public.posts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.likes (
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
GRANT SELECT ON public.likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.likes TO authenticated;
GRANT ALL ON public.likes TO service_role;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "likes_public_read" ON public.likes FOR SELECT USING (true);
CREATE POLICY "likes_insert_own" ON public.likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "likes_delete_own" ON public.likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comments TO authenticated;
GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "comments_public_read" ON public.comments FOR SELECT USING (true);
CREATE POLICY "comments_write_own" ON public.comments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.follows (
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);
GRANT SELECT ON public.follows TO anon;
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "follows_public_read" ON public.follows FOR SELECT USING (true);
CREATE POLICY "follows_insert_own" ON public.follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);
CREATE POLICY "follows_delete_own" ON public.follows FOR DELETE TO authenticated USING (auth.uid() = follower_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, city)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)) || '_' || substr(NEW.id::text, 1, 4),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'city'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE POLICY "garden_photos_read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'garden-photos');
CREATE POLICY "garden_photos_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'garden-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "garden_photos_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'garden-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

INSERT INTO public.crops (id, name, emoji, growth_days, water_need, water_days_interval, fertilizer, fertilizer_days_interval, sun_need, temp_min, temp_max, care_notes, planting_months, area_per_plant_m2, seed_grams_per_m2, seed_saving, seed_savable) VALUES
('domates','Domates','🍅',90,'Düzenli, haftada 3-4 kez derin sulama',3,'15-15-15 kompoze, meyve döneminde potasyumlu',21,'Günde 6-8 saat tam güneş',18,28,'Koltuk alma yapın, bitkiyi herek ile destekleyin. Yaprakları ıslatmadan dipten sulayın.','{3,4,5}',0.4,0.5,'Olgun meyvenin çekirdeklerini suda 2-3 gün fermente edip yıkayın ve kurutun. Atalık çeşitlerde tohum ertesi yıl aynı ürünü verir; hibrit (F1) tohumlarda vermez.',true),
('biber','Biber','🌶️',95,'Orta, haftada 2-3 kez',3,'Azotlu gübre fideleme sonrası, sonra kompoze',21,'Günde 6+ saat tam güneş',18,30,'Aşırı sudan kaçının, kök çürüklüğü yapar. Rüzgârdan koruyun.','{3,4,5}',0.3,0.4,'Tam olgunlaşıp kırmızıya dönen meyveyi kurutun, çekirdeklerini ayırıp gölgede kurutun.',true),
('salatalik','Salatalık','🥒',55,'Yüksek, her gün veya gün aşırı',1,'Haftada bir sıvı organik gübre',14,'Günde 6+ saat güneş',18,30,'Tırmanması için ip veya file kurun. Toprak nemini sabit tutun, yoksa meyve acılaşır.','{4,5,6}',0.5,0.6,'Tohum için meyveyi sararıp yumuşayana kadar bitkide bırakın, çekirdeği fermente edip kurutun.',true),
('marul','Marul','🥬',45,'Sık ve az, toprak sürekli nemli',2,'Azot ağırlıklı hafif gübre',21,'Yarı gölge de olur, 4-6 saat güneş',10,22,'Sıcakta acılaşır, yazın gölgede yetiştirin. Dış yapraklardan hasat edebilirsiniz.','{2,3,4,8,9,10}',0.06,1.0,'Bitkinin çiçeğe kalkmasını bekleyin, tüylü tohumları kuruyunca toplayın.',true),
('roka','Roka','🌿',35,'Orta, toprak nemli kalmalı',2,'Gerekmez, kompost yeterli',30,'4-6 saat güneş',8,22,'Çok hızlı büyür, 3-4 hafta sonra kesip toplayın. Sıcakta acılaşır.','{2,3,4,9,10}',0.04,1.5,'Çiçeklendikten sonra oluşan kapsülleri kuruyunca toplayıp ufalayın. Kolayca tohum verir.',true),
('maydanoz','Maydanoz','🌿',70,'Orta, haftada 2-3 kez',3,'Ayda bir organik gübre',30,'Yarı gölge veya güneş',10,25,'Çimlenmesi yavaştır, tohumu ekmeden önce bir gece suda bekletin.','{3,4,9,10}',0.04,1.2,'İkinci yıl çiçeklenir ve bol tohum verir, şemsiye kuruyunca toplayın.',true),
('feslegen','Fesleğen','🌿',60,'Orta, toprak kurumadan',2,'Ayda bir hafif gübre',30,'Günde 5-6 saat güneş',18,30,'Uç alma yapın, çalılaşır. Soğuğa dayanıksızdır.','{4,5,6}',0.09,0.8,'Çiçek başakları kahverengileşince kesip kurutun, siyah tohumları ayıklayın.',true),
('sogan','Soğan','🧅',120,'Az, haftada 1-2 kez',5,'Ekim öncesi çiftlik gübresi',40,'Tam güneş',10,25,'Hasada 2 hafta kala sulamayı kesin. Yapraklar devrilince hasat edin.','{2,3,9,10}',0.02,8,'İkinci yıl ekilen soğan çiçek verip siyah tohum oluşturur. Ayrıca arpacık soğanı ile çoğaltılabilir.',true),
('sarimsak','Sarımsak','🧄',210,'Az, haftada 1',7,'Ekim öncesi organik gübre',60,'Tam güneş',5,25,'Kasım-Aralıkta dikilir, yazın hasat edilir. Fazla sudan hoşlanmaz.','{10,11,12}',0.02,50,'Tohum satın almaya gerek yok: hasat ettiğiniz baştan ayırdığınız dişleri doğrudan dikebilirsiniz.',true),
('havuc','Havuç','🥕',80,'Orta, düzenli',3,'Taze gübre kullanmayın, kompost yeterli',30,'Tam güneş veya yarı gölge',12,24,'Toprağı derin ve taşsız hazırlayın, yoksa çatallanır. Seyreltme yapın.','{3,4,8,9}',0.01,1.0,'İkinci yıl çiçeklenip şemsiye şeklinde tohum verir.',true),
('patates','Patates','🥔',100,'Orta, çiçeklenmede artırın',4,'Dikimde kompoze gübre',30,'Tam güneş',12,24,'Boğaz doldurma yapın, yumrular ışık görmesin (yeşillenir).','{2,3,4}',0.1,150,'Tohum satın almaya gerek yok: gözlenmiş (filizlenmiş) yumrular doğrudan dikilir.',true),
('kabak','Kabak','🎃',60,'Yüksek, gün aşırı derin sulama',2,'Haftada bir organik gübre',14,'Tam güneş',18,30,'Geniş alan ister. Dipten sulayın, yapraklarda küllenme olur.','{4,5,6}',1.0,0.4,'Tam olgunlaşan meyvenin çekirdeklerini yıkayıp kurutun. Yakın çeşitlerle melezlenebilir.',true),
('patlican','Patlıcan','🍆',110,'Orta-yüksek, haftada 3',3,'Kompoze + meyvede potasyum',21,'Günde 7+ saat güneş',20,32,'Sıcak sever, geç dikim yapın. Destek çubuğu kullanın.','{4,5}',0.4,0.3,'Aşırı olgunlaşıp sararan meyveden çekirdek alın, yıkayıp kurutun.',true),
('fasulye','Fasulye','🫘',70,'Orta, çiçeklenmede düzenli',3,'Azota ihtiyacı azdır, kompost yeterli',30,'Tam güneş',16,28,'Sırık fasulyeye herek kurun. Kendi azotunu topraktan bağlar.','{4,5,6}',0.1,15,'Baklalar bitkide kuruyana kadar bekleyin, kuruyunca ayıklayın. En kolay tohum alınan üründür.',true),
('bezelye','Bezelye','🫛',80,'Orta, düzenli',3,'Kompost yeterli',30,'Tam güneş veya yarı gölge',8,20,'Serin sever. Tırmanması için file gerekir.','{2,3,9,10}',0.08,20,'Baklalar bitkide kuruyunca toplayın, taneleri kurutup saklayın.',true),
('ispanak','Ispanak','🥬',50,'Orta, toprak nemli',2,'Azotlu gübre',21,'Yarı gölge veya güneş',5,20,'Serin havada iyi büyür. Yaz sıcağında çiçeğe kalkar.','{2,3,8,9,10}',0.04,3,'Çiçeğe kalkan bitkilerden tohum toplayın; erkek ve dişi bitki ayrıdır.',true),
('turp','Turp','🌰',30,'Düzenli, toprak sürekli nemli',2,'Gerekmez',40,'Güneş veya yarı gölge',8,24,'En hızlı yetişen üründür. Geç hasatta odunlaşır.','{2,3,4,8,9,10}',0.01,2,'Birkaç bitkiyi hasat etmeden bırakın, çiçeklenip kapsül verir, kuruyunca toplayın.',true),
('misir','Mısır','🌽',95,'Yüksek, özellikle koçan döneminde',2,'Azotlu gübre, iki kez',25,'Tam güneş',16,32,'Rüzgârla tozlaştığı için tek sıra değil blok halinde ekin.','{4,5,6}',0.15,10,'Koçanı bitkide kuruyana kadar bırakın, taneleri ayırıp kurutun.',true),
('cilek','Çilek','🍓',120,'Orta, düzenli',3,'Çiçeklenmede potasyumlu gübre',21,'Günde 6 saat güneş',12,26,'Meyveler toprağa değmesin, altına saman serin. Kollarını budayın.','{3,4,9,10}',0.09,0.2,'Tohumdan yetiştirmek zordur; kolları (stolon) köklendirilerek çoğaltmak çok daha kolaydır.',true),
('lahana','Lahana','🥬',100,'Orta-yüksek',3,'Azotlu gübre, iki kez',25,'Tam güneş',5,22,'Serin sever. Kelebek larvasına karşı kontrol edin.','{6,7,8,9}',0.25,0.5,'İkinci yıl çiçeklenip kapsül verir; yakın türlerle melezlenir.',true),
('brokoli','Brokoli','🥦',90,'Orta-yüksek, düzenli',3,'Azot + kalsiyum',25,'Tam güneş',8,22,'Ana başı kestikten sonra yan sürgünler verir.','{7,8,9}',0.25,0.4,'Çiçeklenmesine izin verip kapsüller kuruyunca tohum toplayın.',true),
('karnabahar','Karnabahar','🥬',100,'Yüksek, toprak nemli',2,'Azotlu + bor',25,'Tam güneş',8,22,'Beyaz kalması için yaprakları başın üzerine bağlayın.','{7,8,9}',0.25,0.4,'İkinci yıl tohum verir, yakın türlerle melezlenmemesine dikkat edin.',true),
('nane','Nane','🌿',70,'Yüksek, toprak sürekli nemli',2,'Az gübre yeterli',40,'Yarı gölge',12,26,'Çok yayılır, saksıda yetiştirmek daha iyidir.','{3,4,5,9}',0.09,1.0,'Tohumdan zordur; kök ve gövde parçalarıyla çok kolay çoğaltılır.',true),
('pancar','Pancar','🫜',90,'Orta, düzenli',3,'Kompost yeterli',30,'Tam güneş',8,24,'Seyreltme yapın, bir tohum kümesinden birden fazla fide çıkar.','{3,4,8,9}',0.02,3,'İkinci yıl çiçeklenip tohum kümeleri verir, kuruyunca toplayın.',true);
