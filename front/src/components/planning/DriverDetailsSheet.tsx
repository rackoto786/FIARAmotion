import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    User,
    Phone,
    Mail,
    MapPin,
    Calendar,
    Briefcase,
    Clock,
    Car,
    ChevronRight,
    PlusCircle
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { format, parseISO, differenceInYears } from 'date-fns';

interface DriverDetailsSheetProps {
    isOpen: boolean;
    onClose: () => void;
    driver: any;
    missions: any[];
    vehicles: any[];
    onAssignMission: () => void;
}

export const DriverDetailsSheet: React.FC<DriverDetailsSheetProps> = ({
    isOpen,
    onClose,
    driver,
    missions,
    vehicles,
    onAssignMission
}) => {
    if (!driver) return null;
    const { user } = useAuth();
    const isDriver = user?.role === 'driver';

    const experience = driver.dateEmbauche
        ? differenceInYears(new Date(), parseISO(driver.dateEmbauche))
        : 0;

    const STATUS_CONFIG: Record<string, { label: string, color: string }> = {
        'actif': { label: 'Disponible', color: 'bg-emerald-500' },
        'en_conge': { label: 'En congé', color: 'bg-amber-500' },
        'inactif': { label: 'Hors service', color: 'bg-slate-500' },
        'en_mission': { label: 'En mission', color: 'bg-blue-500' }
    };

    // Determine if driver is "En mission" based on current missions
    const isEnMission = missions.some(m => {
        const now = new Date().toISOString();
        return m.dateDebut <= now && m.dateFin >= now && m.status === 'acceptee';
    });

    const currentStatus = isEnMission ? 'en_mission' : (driver.statut || 'actif');
    const statusInfo = STATUS_CONFIG[currentStatus] || STATUS_CONFIG['actif'];

    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent className="sm:max-w-md overflow-y-auto custom-scrollbar border-l border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-0">
                <SheetHeader className="p-6 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 sticky top-0 z-10">
                    <div className="flex justify-between items-center">
                        <SheetTitle className="text-xl font-bold">Détails du chauffeur</SheetTitle>
                    </div>
                </SheetHeader>

                <div className="p-6 space-y-8">
                    {/* Profile Section */}
                    <div className="flex flex-col items-center space-y-4">
                        <div className="h-24 w-24 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center border-4 border-white dark:border-zinc-800 shadow-xl">
                            {driver.avatar ? (
                                <img src={driver.avatar} alt={driver.nom} className="h-full w-full rounded-full object-cover" />
                            ) : (
                                <User className="h-12 w-12 text-blue-600 dark:text-blue-400" />
                            )}
                        </div>
                        <div className="text-center">
                            <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                                {driver.prenom} {driver.nom}
                            </h2>
                            <p className="text-xs font-mono text-slate-500 mt-1 uppercase tracking-widest">ID: {driver.id.slice(0, 8)}</p>
                            <Badge className={cn("mt-4 px-4 py-1 border-none shadow-md", statusInfo.color)}>
                                {statusInfo.label}
                            </Badge>
                        </div>
                    </div>

                    {/* Contact Information */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Informations de contact</h3>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/50 backdrop-blur-sm">
                            <CardContent className="p-4 space-y-4">
                                <div className="flex items-center gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500">
                                        <Phone className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-bold">{driver.telephone || "Non renseigné"}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500">
                                        <Mail className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-bold truncate">{driver.email || "Non renseigné"}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500">
                                        <MapPin className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-bold whitespace-pre-wrap">{driver.adresse || "78 Rue de Rivoli, 75004 Paris"}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Professional Information */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Informations professionnelles</h3>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/50 backdrop-blur-sm">
                            <CardContent className="p-4 space-y-4">
                                <div className="flex items-start gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500">
                                        <Calendar className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Permis de conduire</p>
                                        <p className="text-sm font-bold mt-0.5">{driver.permis || "B"}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500">
                                        <Briefcase className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Expérience</p>
                                        <p className="text-sm font-bold mt-0.5">{experience} ans</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Daily Missions */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Missions du jour</h3>
                        {missions.length === 0 ? (
                            <div className="text-center p-8 bg-slate-100 dark:bg-zinc-900/30 rounded-2xl border-2 border-dashed border-slate-200 dark:border-zinc-800 text-slate-400">
                                <Clock className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                <p className="text-sm font-medium">Aucune mission planifiée aujourd'hui</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {missions.map((mission) => {
                                    const vehicle = vehicles.find(v => v.id === mission.vehiculeId);
                                    return (
                                        <Card key={mission.id} className="border-none shadow-md bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500">
                                            <CardContent className="p-4">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                                                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                                                        {format(parseISO(mission.dateDebut), 'HH:mm')} - {format(parseISO(mission.dateFin), 'HH:mm')}
                                                    </span>
                                                </div>
                                                <h4 className="font-bold text-slate-900 dark:text-white mb-1 truncate">{mission.titre || mission.description}</h4>
                                                <div className="flex flex-col gap-1 text-slate-500 dark:text-slate-400">
                                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                                        <Car className="w-3 h-3 flex-shrink-0" />
                                                        <span className="text-[10px] truncate">{vehicle ? `${vehicle.marque} ${vehicle.modele} (${vehicle.immatriculation})` : "Véhicule non assigné"}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                                        <MapPin className="w-3 h-3 flex-shrink-0" />
                                                        <span className="text-[10px] truncate">{mission.lieuDestination || "Destination non précisée"}</span>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Actions */}
                    {!isDriver && (
                        <div className="pt-4 space-y-3">
                            <Button
                                className="w-full h-12 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold rounded-xl transition-all hover:scale-[1.02] shadow-lg shadow-black/10"
                                onClick={() => onAssignMission()}
                            >
                                <PlusCircle className="mr-2 h-5 w-5" />
                                Assigner une mission
                            </Button>
                        </div>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
};
