/*
  # Create content management tables for knowledge base and teaching slides

  1. New Tables
    - `content_documents`
      - `id` (uuid, primary key)
      - `title` (text) - Document title
      - `file_url` (text) - URL to the document
      - `file_type` (text) - File extension (pdf, docx, txt, md)
      - `category` (text) - Document category
      - `uploaded_by` (uuid) - References auth.users
      - `status` (text) - active/archived, defaults to 'active'
      - `created_at` (timestamptz) - Upload timestamp
    
    - `slide_assets`
      - `id` (uuid, primary key)
      - `topic` (text) - Topic slug (e.g., "azure-app-service")
      - `title` (text) - Slide title (e.g., "Architecture")
      - `image_url` (text) - URL to the slide image
      - `keywords` (text) - Comma-separated keywords for matching
      - `slide_order` (int) - Order within the topic
      - `uploaded_by` (uuid) - References auth.users
      - `created_at` (timestamptz) - Upload timestamp
  
  2. Security
    - Enable RLS on both tables
    - Admins can insert/update/delete all content
    - All authenticated users can view active content
  
  3. Indexes
    - Index on topic for slide_assets for fast lookups
    - Index on status for content_documents for filtering
*/

-- Create content_documents table
CREATE TABLE IF NOT EXISTS content_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  file_url text NOT NULL,
  file_type text NOT NULL,
  category text DEFAULT 'general',
  uploaded_by uuid REFERENCES auth.users(id),
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now()
);

-- Create slide_assets table
CREATE TABLE IF NOT EXISTS slide_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  title text NOT NULL,
  image_url text NOT NULL,
  keywords text,
  slide_order int DEFAULT 0,
  uploaded_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_content_documents_status ON content_documents(status);
CREATE INDEX IF NOT EXISTS idx_slide_assets_topic ON slide_assets(topic);

-- Enable RLS
ALTER TABLE content_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE slide_assets ENABLE ROW LEVEL SECURITY;

-- Policies for content_documents
CREATE POLICY "Admins can insert content documents"
  ON content_documents FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update content documents"
  ON content_documents FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete content documents"
  ON content_documents FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Authenticated users can view active content documents"
  ON content_documents FOR SELECT
  TO authenticated
  USING (status = 'active');

-- Policies for slide_assets
CREATE POLICY "Admins can insert slide assets"
  ON slide_assets FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update slide assets"
  ON slide_assets FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete slide assets"
  ON slide_assets FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Authenticated users can view slide assets"
  ON slide_assets FOR SELECT
  TO authenticated
  USING (true);