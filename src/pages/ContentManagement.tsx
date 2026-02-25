import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Upload, FileText, Trash2, Calendar, Image as ImageIcon } from 'lucide-react';

type ContentDocument = {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  category: string;
  status: string;
  created_at: string;
};

type SlideAsset = {
  id: string;
  topic: string;
  title: string;
  image_url: string;
  keywords: string;
  slide_order: number;
  created_at: string;
};

export function ContentManagement() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'knowledge' | 'slides'>('knowledge');
  const [documents, setDocuments] = useState<ContentDocument[]>([]);
  const [slides, setSlides] = useState<SlideAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [slideForm, setSlideForm] = useState({
    topic: '',
    title: '',
    keywords: '',
    slideOrder: 0,
  });

  useEffect(() => {
    if (profile?.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
    fetchContent();
  }, []);

  const fetchContent = async () => {
    const { data: docs } = await supabase
      .from('content_documents')
      .select('*')
      .order('created_at', { ascending: false });

    const { data: slidesData } = await supabase
      .from('slide_assets')
      .select('*')
      .order('topic', { ascending: true })
      .order('slide_order', { ascending: true });

    if (docs) setDocuments(docs);
    if (slidesData) setSlides(slidesData);
    setLoading(false);
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `documents/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('documents')
        .getPublicUrl(filePath);

      await supabase.from('content_documents').insert({
        title: file.name,
        file_url: publicUrl,
        file_type: fileExt || 'unknown',
        category: 'general',
        uploaded_by: profile?.id,
        status: 'active',
      });

      fetchContent();
      alert('Document uploaded successfully!');
    } catch (error: any) {
      console.error('Error uploading document:', error);
      alert('Failed to upload document: ' + error.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSlideUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!slideForm.topic || !slideForm.title) {
      alert('Please fill in topic and title before uploading');
      return;
    }

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${slideForm.slideOrder.toString().padStart(2, '0')}-${slideForm.title.toLowerCase().replace(/\s+/g, '-')}.${fileExt}`;
      const topicSlug = slideForm.topic.toLowerCase().replace(/\s+/g, '-');
      const filePath = `slides/${topicSlug}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('slides')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('slides')
        .getPublicUrl(filePath);

      await supabase.from('slide_assets').insert({
        topic: topicSlug,
        title: slideForm.title,
        image_url: publicUrl,
        keywords: slideForm.keywords,
        slide_order: slideForm.slideOrder,
        uploaded_by: profile?.id,
      });

      fetchContent();
      setSlideForm({ topic: '', title: '', keywords: '', slideOrder: 0 });
      alert('Slide uploaded successfully!');
    } catch (error: any) {
      console.error('Error uploading slide:', error);
      alert('Failed to upload slide: ' + error.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;

    const { error } = await supabase
      .from('content_documents')
      .update({ status: 'archived' })
      .eq('id', id);

    if (!error) {
      fetchContent();
    }
  };

  const handleDeleteSlide = async (id: string) => {
    if (!confirm('Are you sure you want to delete this slide?')) return;

    const { error } = await supabase
      .from('slide_assets')
      .delete()
      .eq('id', id);

    if (!error) {
      fetchContent();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back to Dashboard</span>
            </button>
            <h1 className="text-xl font-bold text-gray-900">Content Management</h1>
            <div className="w-32"></div>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
          <div className="flex space-x-4 border-b border-gray-200 mb-6">
            <button
              onClick={() => setActiveTab('knowledge')}
              className={`pb-4 px-2 font-semibold transition-colors ${
                activeTab === 'knowledge'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Knowledge Files
            </button>
            <button
              onClick={() => setActiveTab('slides')}
              className={`pb-4 px-2 font-semibold transition-colors ${
                activeTab === 'slides'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Teaching Slides
            </button>
          </div>

          {activeTab === 'knowledge' ? (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Upload Knowledge Files</h2>
              <p className="text-gray-600 mb-6">
                Upload documents to expand Prasad AI's knowledge base. Supported formats: PDF, DOCX, TXT, MD
              </p>

              <label className="flex items-center justify-center w-full p-8 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors bg-gray-50">
                <div className="text-center">
                  <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-gray-700 mb-1">
                    {uploading ? 'Uploading...' : 'Click to upload or drag and drop'}
                  </p>
                  <p className="text-xs text-gray-500">PDF, DOCX, TXT, or MD (MAX. 10MB)</p>
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={handleDocumentUpload}
                  disabled={uploading}
                />
              </label>
            </div>
          ) : (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Upload Teaching Slides</h2>
              <p className="text-gray-600 mb-6">
                Upload visual teaching materials. These slides will be shown during AI explanations.
              </p>

              <div className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Topic <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={slideForm.topic}
                      onChange={(e) => setSlideForm({ ...slideForm, topic: e.target.value })}
                      placeholder="e.g., azure-app-service"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Slide Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={slideForm.title}
                      onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })}
                      placeholder="e.g., Architecture"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Keywords
                    </label>
                    <input
                      type="text"
                      value={slideForm.keywords}
                      onChange={(e) => setSlideForm({ ...slideForm, keywords: e.target.value })}
                      placeholder="e.g., scaling,webapp,architecture"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Slide Order
                    </label>
                    <input
                      type="number"
                      value={slideForm.slideOrder}
                      onChange={(e) => setSlideForm({ ...slideForm, slideOrder: parseInt(e.target.value) || 0 })}
                      placeholder="0"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center justify-center w-full p-8 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors bg-gray-50">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-gray-700 mb-1">
                    {uploading ? 'Uploading...' : 'Click to upload slide image'}
                  </p>
                  <p className="text-xs text-gray-500">PNG or SVG (MAX. 5MB)</p>
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept=".png,.svg"
                  onChange={handleSlideUpload}
                  disabled={uploading}
                />
              </label>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center space-x-2">
            <FileText className="w-6 h-6 text-blue-600" />
            <span>Knowledge Base</span>
          </h2>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading content...</p>
            </div>
          ) : documents.filter(d => d.status === 'active').length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No documents uploaded yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {documents.filter(d => d.status === 'active').map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-center space-x-4">
                    <FileText className="w-8 h-8 text-blue-600" />
                    <div>
                      <h3 className="font-semibold text-gray-900">{doc.title}</h3>
                      <div className="flex items-center space-x-4 text-sm text-gray-500 mt-1">
                        <span className="uppercase">{doc.file_type}</span>
                        <span>•</span>
                        <div className="flex items-center space-x-1">
                          <Calendar className="w-4 h-4" />
                          <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteDocument(doc.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center space-x-2">
            <ImageIcon className="w-6 h-6 text-blue-600" />
            <span>Teaching Slides</span>
          </h2>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading slides...</p>
            </div>
          ) : slides.length === 0 ? (
            <div className="text-center py-12">
              <ImageIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No slides uploaded yet</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(
                slides.reduce((acc, slide) => {
                  if (!acc[slide.topic]) acc[slide.topic] = [];
                  acc[slide.topic].push(slide);
                  return acc;
                }, {} as Record<string, SlideAsset[]>)
              ).map(([topic, topicSlides]) => (
                <div key={topic} className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-bold text-lg text-gray-900 mb-3 capitalize">
                    {topic.replace(/-/g, ' ')}
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {topicSlides.map((slide) => (
                      <div
                        key={slide.id}
                        className="border border-gray-200 rounded-lg p-3 hover:border-blue-300 transition-colors"
                      >
                        <div className="aspect-video bg-gray-100 rounded-lg mb-3 overflow-hidden">
                          <img
                            src={slide.image_url}
                            alt={slide.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{slide.title}</h4>
                            <div className="text-xs text-gray-500 mt-1">
                              <span>Order: {slide.slide_order}</span>
                              {slide.keywords && (
                                <>
                                  <span className="mx-2">•</span>
                                  <span>Keywords: {slide.keywords}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteSlide(slide.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
