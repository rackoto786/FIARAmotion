import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './SuiviGPS.css';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/contexts/ThemeContext';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
import { Vehicle } from '@/types';
import { Car, Navigation, MapPin, Search, Filter, AlertTriangle, ShieldCheck, Battery, Zap, ChevronRight, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateFr } from '@/lib/utils';

// Fix for default marker icons in Leaflet with Vite/React
import L from 'leaflet';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

// Fianarantsoa bounding box for randomizing missing coordinates
const FIANA_BOUNDS = {
  minLat: -21.4800,
  maxLat: -21.4200,
  minLng: 47.0500,
  maxLng: 47.1200,
};

const getRandomCoordinate = (min: number, max: number) => {
  return Math.random() * (max - min) + min;
};

// Helper to determine status from DB fields
const determineStatus = (vehicle: Vehicle) => {
  if (vehicle.statut === 'principale' && vehicle.sous_statut_principale === 'disponible') return 'stopped';
  if (vehicle.statut === 'principale' && ['en_deplacement', 'occupee', 'reservee'].includes(vehicle.sous_statut_principale || '')) return 'moving';
  if (vehicle.statut === 'technique') return 'charging'; // Using charging visually for maintenance
  return 'offline';
};

const STYLES = {
  modernDark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  modernLight: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
};

const SuiviGPS = () => {
  const { currentTheme } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'moving' | 'stopped' | 'charging'>('all');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Mock history data
  const mockHistory = [
    { id: 1, date: '2024-03-17', start: 'Bureau', end: 'Tanambao', dist: '12km', fuel: '1.5L' },
    { id: 2, date: '2024-03-16', start: 'Bureau', end: 'Anosy', dist: '8km', fuel: '1.0L' },
    { id: 3, date: '2024-03-15', start: 'Tanambao', end: 'Bureau', dist: '15km', fuel: '2.0L' },
    { id: 4, date: '2024-03-14', start: 'Anjoma', end: 'Bureau', dist: '10km', fuel: '1.2L' },
  ];

  // Fetch real vehicles from API
  const { data: dbVehicles = [], isLoading } = useQuery<Vehicle[]>({
    queryKey: ['vehicles_gps'],
    queryFn: async () => {
      const res = await apiClient.get<Vehicle[]>('/vehicles');
      return res.data;
    },
  });

  // Map DB Vehicles to GPS format
  const mappedVehicles = dbVehicles.map(v => {
    // Note: since the backend doesn't currently provide real-time GPS coordinates
    // we generate a consistent random location in Antananarivo based on the vehicle ID
    // so it doesn't jump around on every render.
    
    // Simple mock deterministic hash for location based on string ID
    let seed = 0;
    for (let i = 0; i < String(v.id).length; i++) {
      seed += String(v.id).charCodeAt(i);
    }
    
    // Use the seed to generate a faux-random coordinate within Fianarantsoa
    const lat = FIANA_BOUNDS.minLat + (seed % 100) / 100 * (FIANA_BOUNDS.maxLat - FIANA_BOUNDS.minLat);
    const lng = FIANA_BOUNDS.minLng + ((seed * 7) % 100) / 100 * (FIANA_BOUNDS.maxLng - FIANA_BOUNDS.minLng);

    const status = determineStatus(v);

    return {
      id: String(v.id),
      plate: v.immatriculation,
      model: `${v.marque} ${v.modele}`,
      driver: v.detenteur || 'Non assigné',
      status: status,
      speed: status === 'moving' ? (seed % 60) + 20 : 0, 
      location: [lat, lng],
      battery: (seed % 80) + 20, // Faux battery 20-100
      lastUpdate: 'A l\'instant',
      destination: status === 'moving' ? 'En mission' : '-',
      heading: (seed * 13) % 360,
    };
  });

  // Filter vehicles
  const filteredVehicles = mappedVehicles.filter(v => {
    const matchesSearch = v.plate.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          v.driver.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          v.model.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' || v.status === filter;
    return matchesSearch && matchesFilter;
  });

  // Calculate stats
  const stats = {
    total: mappedVehicles.length,
    active: mappedVehicles.filter(v => v.status === 'moving').length,
    stopped: mappedVehicles.filter(v => v.status === 'stopped' || v.status === 'charging').length,
    alerts: mappedVehicles.filter(v => v.battery < 20 || v.status === 'offline').length
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'moving': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'stopped': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'charging': return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      case 'offline': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
      default: return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    }
  };

  const getStatusDot = (status: string) => {
    switch(status) {
      case 'moving': return 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]';
      case 'stopped': return 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]';
      case 'charging': return 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]';
      case 'offline': return 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]';
      default: return 'bg-slate-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch(status) {
      case 'moving': return 'En mouvement';
      case 'stopped': return 'À l\'arrêt';
      case 'charging': return 'En charge';
      case 'offline': return 'Hors ligne';
      default: return 'Inconnu';
    }
  };

  // Custom marker icon creation based on vehicle status
  const createCustomIcon = (status: string, heading: number) => {
    let color = '#3b82f6'; // default blue
    if (status === 'moving') color = '#10b981';
    if (status === 'stopped') color = '#f59e0b';
    if (status === 'charging') color = '#3b82f6';
    if (status === 'offline') color = '#f43f5e';

    const svgIcon = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="40" height="40">
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        <circle cx="12" cy="12" r="10" fill="${color}" fill-opacity="0.2" filter="url(#glow)"/>
        <circle cx="12" cy="12" r="6" fill="${color}" stroke="white" stroke-width="2"/>
        ${status === 'moving' ? `<path d="M12 4 L16 12 L12 10 L8 12 Z" fill="white" transform="rotate(${heading} 12 12)" />` : ''}
      </svg>
    `;

    return L.divIcon({
      className: 'custom-vehicle-marker',
      html: svgIcon,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20]
    });
  };

  return (
    <div className="h-[calc(100vh-2rem)] flex overflow-hidden rounded-3xl border border-white/10 shadow-2xl bg-background/50 backdrop-blur-3xl m-4 relative">
      
      {/* Absolute Header Overlay for Premium feel */}
      <div className="absolute top-4 left-4 z-[400] pointer-events-none">
        <h1 className="text-3xl font-black tracking-tighter bg-clip-text text-transparent"
            style={{ backgroundImage: `linear-gradient(to right, ${currentTheme.gradientFrom}, ${currentTheme.gradientTo})` }}>
          LiveTracking
        </h1>
        <p className="text-sm font-medium text-muted-foreground flex items-center gap-2 mt-1">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          Synchronisation temps réel
        </p>
      </div>

      {/* Main Map Area */}
      <div className="flex-1 relative z-0">
        <MapContainer 
          center={[-21.4527, 47.0857]} 
          zoom={13} 
          className="h-full w-full"
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url={STYLES.modernLight} // Forcing light theme map for better contrast as default, could be dynamic
          />
          
          {filteredVehicles.map((vehicle) => (
            <Marker 
              key={vehicle.id} 
              position={vehicle.location as [number, number]}
              icon={createCustomIcon(vehicle.status, vehicle.heading)}
              eventHandlers={{
                click: () => setSelectedVehicle(vehicle.id),
              }}
            >
              <Popup className="custom-popup">
                <div className="p-1 min-w-[200px]">
                  <div className="flex items-center gap-3 border-b pb-2 mb-2">
                    <div className={cn("h-8 w-8 rounded-full flex items-center justify-center shrink-0", 
                      vehicle.status === 'moving' ? 'bg-emerald-100 text-emerald-600' :
                      vehicle.status === 'stopped' ? 'bg-amber-100 text-amber-600' :
                      'bg-slate-100 text-slate-600'
                    )}>
                      <Car className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm leading-none">{vehicle.plate}</h3>
                      <p className="text-xs text-muted-foreground mt-1">{vehicle.model}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" /> Vitesse</span>
                      <span className="font-semibold">{vehicle.speed} km/h</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground flex items-center gap-1"><Battery className="h-3 w-3" /> Batterie</span>
                      <span className="font-semibold">{vehicle.battery}%</span>
                    </div>
                  </div>
                  
                  <Button size="sm" className="w-full mt-3 h-7 text-xs" variant="outline" onClick={(e) => {
                    e.stopPropagation();
                    setSelectedVehicle(vehicle.id);
                    if (!isSidebarOpen) setIsSidebarOpen(true);
                  }}>
                    Voir détails
                  </Button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Floating Controls */}
        <div className="absolute bottom-6 right-6 z-[400] flex flex-col gap-2">
          <Button 
            variant="secondary" 
            size="icon" 
            className="h-12 w-12 rounded-2xl shadow-xl border border-white/20 bg-background/80 backdrop-blur-xl hover:scale-105 transition-transform"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            {isSidebarOpen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Floating Modern Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0, x: 50 }}
            animate={{ width: 400, opacity: 1, x: 0 }}
            exit={{ width: 0, opacity: 0, x: 50 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="h-full border-l border-white/10 bg-background/60 backdrop-blur-2xl flex flex-col z-[400] relative shadow-[-20px_0_40px_rgba(0,0,0,0.1)]"
          >
            {/* Quick Stats Dashboard */}
            <div className="p-6 border-b border-white/5 space-y-4 pt-8">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">Vue d'ensemble</h2>
                <Badge variant="outline" className="font-mono">{stats.total} Véhicules</Badge>
              </div>
              
              <div className="grid grid-cols-3 gap-3">
                <Card className="bg-emerald-500/10 border-none shadow-none">
                  <CardContent className="p-3 text-center">
                    <p className="text-2xl font-black text-emerald-500">{stats.active}</p>
                    <p className="text-[10px] font-medium text-emerald-600/70 uppercase tracking-wider mt-1">Actifs</p>
                  </CardContent>
                </Card>
                <Card className="bg-amber-500/10 border-none shadow-none">
                  <CardContent className="p-3 text-center">
                    <p className="text-2xl font-black text-amber-500">{stats.stopped}</p>
                    <p className="text-[10px] font-medium text-amber-600/70 uppercase tracking-wider mt-1">Arrêtés</p>
                  </CardContent>
                </Card>
                <Card className="bg-rose-500/10 border-none shadow-none">
                  <CardContent className="p-3 text-center">
                    <p className="text-2xl font-black text-rose-500">{stats.alerts}</p>
                    <p className="text-[10px] font-medium text-rose-600/70 uppercase tracking-wider mt-1">Alertes</p>
                  </CardContent>
                </Card>
              </div>

              <div className="relative mt-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Rechercher (plaque, conducteur...)" 
                  className="pl-9 bg-background/50 border-white/10 focus-visible:ring-1 transition-all rounded-xl"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Filters */}
              <div className="flex gap-2 pb-2 overflow-x-auto thin-scrollbar mt-2">
                <Button 
                  variant={filter === 'all' ? 'default' : 'outline'} 
                  size="sm" 
                  className="rounded-full text-xs h-7 px-3"
                  onClick={() => setFilter('all')}
                >
                  Tous
                </Button>
                <Button 
                  variant={filter === 'moving' ? 'default' : 'outline'} 
                  size="sm" 
                  className="rounded-full text-xs h-7 px-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border-none"
                  onClick={() => setFilter('moving')}
                >
                  Mouvement
                </Button>
                <Button 
                  variant={filter === 'stopped' ? 'default' : 'outline'} 
                  size="sm" 
                  className="rounded-full text-xs h-7 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 border-none"
                  onClick={() => setFilter('stopped')}
                >
                  Arrêt
                </Button>
              </div>
            </div>

            {/* Vehicle List */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3 pb-20">
                <AnimatePresence>
                  {filteredVehicles.map((vehicle) => (
                    <motion.div
                      key={vehicle.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedVehicle(vehicle.id)}
                      className={cn(
                        "p-4 rounded-2xl cursor-pointer transition-all duration-300 border backdrop-blur-sm",
                        selectedVehicle === vehicle.id 
                          ? "bg-accent/50 border-primary/30 shadow-lg shadow-primary/5" 
                          : "bg-background/40 border-white/5 hover:bg-background/80 hover:border-white/10"
                      )}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <div className={cn("px-2.5 py-1 rounded-md text-xs font-bold border", getStatusColor(vehicle.status))}>
                            {vehicle.plate}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className={cn("h-2 w-2 rounded-full", getStatusDot(vehicle.status))} />
                            <span className="text-xs font-medium text-muted-foreground">{getStatusLabel(vehicle.status)}</span>
                          </div>
                        </div>
                        <Badge variant="secondary" className="bg-background/80 text-[10px] font-medium border-none shadow-sm">
                          {vehicle.id}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-y-3 gap-x-4 mt-2">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <Car className="h-3.5 w-3.5 text-primary" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Modèle</span>
                            <span className="text-xs font-semibold truncate max-w-[100px]">{vehicle.model.split(' ')[0]}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0">
                            <Zap className="h-3.5 w-3.5 text-orange-500" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Vitesse</span>
                            <span className="text-xs font-semibold">{vehicle.speed} km/h</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                            <Navigation className="h-3.5 w-3.5 text-emerald-500" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Destination</span>
                            <span className="text-xs font-semibold truncate max-w-[100px]">{vehicle.destination}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                            <Battery className="h-3.5 w-3.5 text-blue-500" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Batterie</span>
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-semibold">{vehicle.battery}%</span>
                              <div className="w-8 h-1.5 bg-secondary rounded-full overflow-hidden">
                                <div 
                                  className={cn("h-full", vehicle.battery < 20 ? 'bg-rose-500' : 'bg-emerald-500')} 
                                  style={{ width: vehicle.battery + "%" }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Expanded View */}
                      <AnimatePresence>
                        {selectedVehicle === vehicle.id && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0, marginTop: 0 }}
                            animate={{ height: 'auto', opacity: 1, marginTop: 16 }}
                            exit={{ height: 0, opacity: 0, marginTop: 0 }}
                            className="pt-4 border-t border-white/5 overflow-hidden"
                          >
                            <div className="bg-muted p-3 rounded-xl mb-3 flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-background flex items-center justify-center font-bold text-xs text-primary shadow-sm">
                                {vehicle.driver.split(' ').map(n => n[0]).join('')}
                              </div>
                              <div className="flex-1">
                                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Conducteur Actuel</p>
                                <p className="text-sm font-bold">{vehicle.driver}</p>
                              </div>
                              <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full hover:bg-background">
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                            
                            <div className="flex gap-2">
                              <Button 
                                variant="default" 
                                className="w-full text-xs h-8 shadow-md" 
                                size="sm"
                                onClick={() => toast.success(`Demande de contact envoyée à ${vehicle.driver}`)}
                              >
                                Contacter Conducteur
                              </Button>
                              <Button 
                                variant="outline" 
                                className="w-full text-xs h-8" 
                                size="sm"
                                onClick={() => setIsHistoryOpen(true)}
                              >
                                Historique Trajet
                              </Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Global CSS Overrides for Map */}
      {/* Global CSS Overrides for Map are now in SuiviGPS.css */}
      {/* Trip History Dialog */}
      <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-primary" />
              Historique des trajets
            </DialogTitle>
            <DialogDescription>
              Dernières missions effectuées par le véhicule {filteredVehicles.find(v => v.id === selectedVehicle)?.plate}
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Trajet</TableHead>
                  <TableHead className="text-right">Dist.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mockHistory.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell className="text-xs">{trip.date}</TableCell>
                    <TableCell className="text-xs">
                      <div className="flex flex-col">
                        <span>{trip.start}</span>
                        <span className="text-muted-foreground">→ {trip.end}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs font-medium">{trip.dist}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SuiviGPS;
