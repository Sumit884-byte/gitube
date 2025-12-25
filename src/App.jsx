import React, { useState, useEffect } from 'react';
import {
    Search, Github, Youtube, AlertCircle, Loader2, Key, Filter,
    Clock, Calendar, TrendingUp, SlidersHorizontal, X,
    Monitor, Mic2, Radio, CreativeCommons, Box, Sun, Moon
} from 'lucide-react';
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Settings } from "@/components/Settings"

export default function App() {
    const [apiKey, setApiKey] = useState('');
    const [query, setQuery] = useState('');
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [showOnlyGithub, setShowOnlyGithub] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [showKeyInput, setShowKeyInput] = useState(false);
    const [theme, setTheme] = useState("dark");

    // Initialize API Key from local storage & Theme
    useEffect(() => {
        const stored = localStorage.getItem("gitube_api_key")
        if (stored) setApiKey(stored)
        else setShowKeyInput(true)

        // Default to dark mode
        document.documentElement.classList.add("dark");
    }, [])

    const toggleTheme = () => {
        const newTheme = theme === "dark" ? "light" : "dark";
        setTheme(newTheme);
        if (newTheme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
    };

    // Filter States
    const [showFilters, setShowFilters] = useState(false);
    const [sortBy, setSortBy] = useState('relevance');
    const [uploadDate, setUploadDate] = useState('any');
    const [duration, setDuration] = useState('any');

    // New Feature Filters
    const [features, setFeatures] = useState({
        hd: false,
        cc: false,
        live: false,
        creativeCommons: false,
        threeD: false
    });

    // Helper to extract the first GitHub link from text
    const extractGithubLink = (text) => {
        if (!text) return null;
        const regex = /(https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9-._]+)/;
        const match = text.match(regex);
        return match ? match[0] : null;
    };

    // Helper to calculate RFC 3339 date for API
    const getPublishedAfter = (period) => {
        const now = new Date();
        switch (period) {
            case 'hour': now.setHours(now.getHours() - 1); break;
            case 'today': now.setHours(now.getHours() - 24); break;
            case 'week': now.setDate(now.getDate() - 7); break;
            case 'month': now.setMonth(now.getMonth() - 1); break;
            case 'year': now.setFullYear(now.getFullYear() - 1); break;
            default: return null;
        }
        return now.toISOString();
    };

    const handleSearch = async (e) => {
        if (e) e.preventDefault();
        if (!apiKey) {
            setError("Please config your API Key in settings.");
            setShowKeyInput(true);
            return;
        }
        if (!query.trim()) return;

        setLoading(true);
        setError(null);
        setVideos([]);
        setHasSearched(true);

        try {
            // Step 1: Build dynamic URL with filters
            let searchUrl = `https://www.googleapis.com/youtube/v3/search?part=id&q=${encodeURIComponent(query)}&type=video&maxResults=25&key=${apiKey}`;

            // Standard Filters
            if (sortBy !== 'relevance') searchUrl += `&order=${sortBy}`;
            if (duration !== 'any') searchUrl += `&videoDuration=${duration}`;

            const publishedAfter = getPublishedAfter(uploadDate);
            if (publishedAfter) searchUrl += `&publishedAfter=${publishedAfter}`;

            // Feature Filters
            if (features.hd) searchUrl += '&videoDefinition=high';
            if (features.cc) searchUrl += '&videoCaption=closedCaption';
            if (features.live) searchUrl += '&eventType=live';
            if (features.creativeCommons) searchUrl += '&videoLicense=creativeCommon';
            if (features.threeD) searchUrl += '&videoDimension=3d';

            const searchRes = await fetch(searchUrl);
            const searchData = await searchRes.json();

            if (!searchRes.ok) {
                throw new Error(searchData.error?.message || 'Failed to search videos');
            }

            if (searchData.items.length === 0) {
                setLoading(false);
                return;
            }

            const videoIds = searchData.items.map(item => item.id.videoId).join(',');

            // Step 2: Fetch full details for those IDs
            const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${videoIds}&key=${apiKey}`;
            const videosRes = await fetch(videosUrl);
            const videosData = await videosRes.json();

            if (!videosRes.ok) {
                throw new Error(videosData.error?.message || 'Failed to fetch video details');
            }

            // Step 3: Process
            const processedVideos = videosData.items.map(video => {
                const description = video.snippet.description;
                const githubLink = extractGithubLink(description);
                return {
                    id: video.id,
                    title: video.snippet.title,
                    channel: video.snippet.channelTitle,
                    thumbnail: video.snippet.thumbnails.medium?.url || video.snippet.thumbnails.default?.url,
                    description: description,
                    publishedAt: new Date(video.snippet.publishedAt).toLocaleDateString(),
                    viewCount: parseInt(video.statistics.viewCount).toLocaleString(),
                    githubLink: githubLink,
                    hasGithub: !!githubLink
                };
            });

            // Sort: GitHub links first, then preserve API/User sort
            const withGithub = processedVideos.filter(v => v.hasGithub);
            const withoutGithub = processedVideos.filter(v => !v.hasGithub);
            setVideos([...withGithub, ...withoutGithub]);

            if (showKeyInput) setShowKeyInput(false);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const visibleVideos = showOnlyGithub ? videos.filter(v => v.hasGithub) : videos;

    const clearFilters = () => {
        setSortBy('relevance');
        setUploadDate('any');
        setDuration('any');
        setFeatures({ hd: false, cc: false, live: false, creativeCommons: false, threeD: false });
    };

    const toggleFeature = (key) => {
        setFeatures(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Count active filters for badge
    const activeFeaturesCount = Object.values(features).filter(Boolean).length;
    const activeFilterCount =
        (sortBy !== 'relevance' ? 1 : 0) +
        (uploadDate !== 'any' ? 1 : 0) +
        (duration !== 'any' ? 1 : 0) +
        activeFeaturesCount;

    return (
        <div className="min-h-screen bg-background text-foreground font-sans transition-colors duration-300">
            {/* Header */}
            <header className="bg-card border-b border-border sticky top-0 z-10 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="bg-primary p-2 rounded-lg">
                            <Github className="w-6 h-6 text-primary-foreground" />
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-red-600 to-primary leading-none">
                                GitTube Finder
                            </h1>
                            <span className="text-[10px] text-muted-foreground font-medium">by Sumit Mishra</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleTheme}
                            className="text-muted-foreground hover:text-foreground"
                        >
                            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={() => setShowKeyInput(!showKeyInput)}
                            className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1"
                        >
                            <Key className="w-4 h-4" />
                            {apiKey ? 'Configured' : 'Set API Key'}
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

                {/* API Key Input Section */}
                {showKeyInput && (
                    <div className="mb-8 animate-in fade-in slide-in-from-top-4">
                        <Settings
                            onSave={(key) => { setApiKey(key); setShowKeyInput(false); setError(null); }}
                            onClose={() => setShowKeyInput(false)}
                        />
                    </div>
                )}

                {/* Search Section */}
                <div className="flex flex-col items-center justify-center mb-8 space-y-6">
                    <div className="text-center space-y-2">
                        <h2 className="text-3xl font-bold text-foreground">Find Tutorials with Code</h2>
                        <p className="text-muted-foreground">Search YouTube and instantly see which videos link to a GitHub repo.</p>
                    </div>

                    <Card className="w-full max-w-3xl border-0 shadow-lg bg-card">
                        <CardContent className="p-6">
                            <form onSubmit={handleSearch} className="relative z-20 flex gap-2">
                                <div className="relative flex-1">
                                    <Input
                                        type="text"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="e.g., 'Next.js 14 tutorial', 'React Native'..."
                                        className="pl-10 py-6 text-lg rounded-lg bg-background"
                                    />
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
                                </div>
                                <Button
                                    type="submit"
                                    disabled={loading || !query}
                                    className="h-auto px-8 py-2 text-lg font-medium"
                                >
                                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Search'}
                                </Button>
                            </form>

                            {/* Filter Toggle Bar */}
                            <div className="mt-4 flex justify-end">
                                <Button
                                    variant="ghost"
                                    onClick={() => setShowFilters(!showFilters)}
                                    className={`flex items-center gap-2 hover:bg-muted ${showFilters ? 'bg-muted' : ''}`}
                                >
                                    <SlidersHorizontal className="w-4 h-4" />
                                    Filters
                                    {activeFilterCount > 0 && (
                                        <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center rounded-full text-[10px]">
                                            {activeFilterCount}
                                        </Badge>
                                    )}
                                </Button>
                            </div>

                            {/* Expanded Filters Panel */}
                            {(showFilters || activeFilterCount > 0) && (
                                <div className="mt-4 pt-4 border-t border-border animate-in fade-in slide-in-from-top-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
                                        {/* Upload Date */}
                                        <div className="space-y-2">
                                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                                <Calendar className="w-3 h-3" /> Upload Date
                                            </label>
                                            <Select value={uploadDate} onValueChange={setUploadDate}>
                                                <SelectTrigger><SelectValue placeholder="Ant time" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="any">Any time</SelectItem>
                                                    <SelectItem value="hour">Last hour</SelectItem>
                                                    <SelectItem value="today">Today</SelectItem>
                                                    <SelectItem value="week">This week</SelectItem>
                                                    <SelectItem value="month">This month</SelectItem>
                                                    <SelectItem value="year">This year</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Duration */}
                                        <div className="space-y-2">
                                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                                <Clock className="w-3 h-3" /> Duration
                                            </label>
                                            <Select value={duration} onValueChange={setDuration}>
                                                <SelectTrigger><SelectValue placeholder="Any duration" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="any">Any duration</SelectItem>
                                                    <SelectItem value="short">Short (&lt; 4 min)</SelectItem>
                                                    <SelectItem value="medium">Medium (4 - 20 min)</SelectItem>
                                                    <SelectItem value="long">Long (&gt; 20 min)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Sort By */}
                                        <div className="space-y-2">
                                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                                <TrendingUp className="w-3 h-3" /> Sort By
                                            </label>
                                            <Select value={sortBy} onValueChange={setSortBy}>
                                                <SelectTrigger><SelectValue placeholder="Relevance" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="relevance">Relevance</SelectItem>
                                                    <SelectItem value="date">Upload date</SelectItem>
                                                    <SelectItem value="viewCount">View count</SelectItem>
                                                    <SelectItem value="rating">Rating</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* Features Section */}
                                    <div>
                                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Features</label>
                                        <div className="flex flex-wrap gap-2">
                                            {[
                                                { key: 'hd', label: 'HD', icon: Monitor },
                                                { key: 'cc', label: 'Subtitles/CC', icon: Mic2 },
                                                { key: 'live', label: 'Live', icon: Radio },
                                                { key: 'creativeCommons', label: 'Creative Commons', icon: CreativeCommons },
                                                { key: 'threeD', label: '3D', icon: Box },
                                            ].map(({ key, label, icon: Icon }) => (
                                                <Badge
                                                    key={key}
                                                    variant={features[key] ? "default" : "outline"}
                                                    className={`cursor-pointer px-3 py-1.5 gap-1.5 text-sm font-normal ${features[key] ? '' : 'hover:bg-muted'}`}
                                                    onClick={() => toggleFeature(key)}
                                                >
                                                    <Icon className="w-3.5 h-3.5" /> {label}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>

                                    {activeFilterCount > 0 && (
                                        <div className="mt-4 pt-3 border-t border-border flex justify-end">
                                            <Button
                                                variant="ghost"
                                                onClick={clearFilters}
                                                className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 h-8 font-medium flex items-center gap-1"
                                            >
                                                <X className="w-3 h-3" /> Clear filters
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {error && (
                        <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-4 py-2 rounded-lg text-sm border border-destructive/20 animate-in fade-in slide-in-from-top-2">
                            <AlertCircle className="w-4 h-4" />
                            {error}
                        </div>
                    )}
                </div>

                {/* Results Controls */}
                {hasSearched && !loading && (
                    <div className="flex flex-col sm:flex-row items-center justify-between mb-6 pb-6 border-b border-border">
                        <div className="text-muted-foreground font-medium mb-4 sm:mb-0">
                            Found {videos.length} videos
                            <span className="mx-2 text-border">|</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                {videos.filter(v => v.hasGithub).length} with GitHub links
                            </span>
                        </div>

                        <Button
                            variant={showOnlyGithub ? "default" : "outline"}
                            onClick={() => setShowOnlyGithub(!showOnlyGithub)}
                            className={`gap-2 ${showOnlyGithub ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}`}
                        >
                            <Filter className="w-4 h-4" />
                            {showOnlyGithub ? 'Showing Code Only' : 'Show All Results'}
                        </Button>
                    </div>
                )}

                {/* Results Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {visibleVideos.map((video) => (
                        <Card
                            key={video.id}
                            className={`group overflow-hidden transition-all duration-300 hover:shadow-lg flex flex-col ${video.hasGithub
                                ? 'border-emerald-500/50 shadow-sm ring-1 ring-emerald-500/20'
                                : 'border-border opacity-80 hover:opacity-100'
                                }`}
                        >
                            {/* Thumbnail */}
                            <div className="relative aspect-video bg-muted overflow-hidden">
                                <img
                                    src={video.thumbnail}
                                    alt={video.title}
                                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                />
                                {video.hasGithub && (
                                    <Badge className="absolute top-2 right-2 bg-emerald-500 hover:bg-emerald-600 gap-1 shadow-sm text-white border-0">
                                        <Github className="w-3 h-3" />
                                        HAS CODE
                                    </Badge>
                                )}
                                <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">
                                    {video.publishedAt}
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-4 flex-1 flex flex-col">
                                <h3 className="font-semibold text-card-foreground line-clamp-2 mb-1 group-hover:text-primary transition-colors">
                                    {video.title}
                                </h3>
                                <p className="text-muted-foreground text-sm mb-3">{video.channel}</p>

                                <div className="mt-auto space-y-3">
                                    {video.hasGithub ? (
                                        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-md p-2.5">
                                            <div className="flex items-start gap-2">
                                                <Github className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                                                <div className="overflow-hidden">
                                                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mb-0.5">Repository Detected:</p>
                                                    <a
                                                        href={video.githubLink}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-xs text-emerald-700 dark:text-emerald-300 hover:underline truncate block w-full"
                                                    >
                                                        {video.githubLink.replace('https://github.com/', '')}
                                                    </a>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-muted/50 border border-border rounded-md p-2.5">
                                            <p className="text-xs text-muted-foreground text-center italic">
                                                No GitHub link in description
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex gap-2">
                                        <Button
                                            asChild
                                            className="flex-1"
                                        >
                                            <a
                                                href={`https://www.youtube.com/watch?v=${video.id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <Youtube className="w-4 h-4 mr-2" />
                                                Watch
                                            </a>
                                        </Button>

                                        {video.hasGithub && (
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="flex-1"
                                            >
                                                <a
                                                    href={video.githubLink}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    <Github className="w-4 h-4 mr-2" />
                                                    Code
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>

                {hasSearched && visibleVideos.length === 0 && (
                    <div className="text-center py-20 bg-card rounded-xl border border-border border-dashed">
                        <div className="bg-muted w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Search className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <h3 className="text-lg font-medium text-foreground">No videos found</h3>
                        <p className="text-muted-foreground max-w-md mx-auto mt-1">
                            {showOnlyGithub
                                ? "We found videos matching your filters, but none had a GitHub link. Try clearing some filters."
                                : "No videos match your current search and filter settings."}
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
}
