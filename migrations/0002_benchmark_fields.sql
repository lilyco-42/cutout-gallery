ALTER TABLE cards ADD COLUMN device_model TEXT NOT NULL DEFAULT 'Unknown Device';
ALTER TABLE cards ADD COLUMN cutout_params_json TEXT NOT NULL DEFAULT '{}';
