import React from 'react';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Calendar,
    MapPin,
    Car,
    User,
    Clock,
    FileText,
    Pencil,
    RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useAuth } from '@/contexts/AuthContext';

interface MissionDetailSheetProps {
    isOpen: boolean;
    onClose: () => void;
    mission: any | null;
    vehicles: any[];
    drivers: any[];
    onEdit?: (mission: any) => void;
    onReschedule?: (mission: any) => void;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    acceptee: { label: 'Acceptée', color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/40' },
    en_attente: { label: 'En attente', color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/40' },
    rejetee: { label: 'Rejetée', color: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/40' },
    cloturee: { label: 'Clôturée', color: 'text-slate-700 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-900/40' },
    planifie: { label: 'Planifiée', color: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/40' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
    Critique: { label: 'Critique', color: 'text-red-600 bg-red-100 dark:bg-red-900/30' },
    Haute: { label: 'Haute', color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30' },
    Moyenne: { label: 'Moyenne', color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30' },
    Basse: { label: 'Basse', color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30' },
    Faible: { label: 'Faible', color: 'text-slate-500 bg-slate-100 dark:bg-slate-900/30' },
};

const TYPE_LABELS: Record<string, string> = {
    bibliotheque_mobile: 'Bibliothèque mobile',
    edp: 'EDP',
    ort: 'ORT',
    dvp: 'DVP',
    visite_stagiaire: 'Visite stagiaire',
    visite_personne_ressource: 'Visite personne ressource',
    achat: 'Achat',
    visiteur: 'Visiteur',
    maintenance: 'Maintenance',
    mission: 'Mission',
    autre: 'Autre type de mission',
};

function formatDateTime(isoString: string) {
    try {
        return format(parseISO(isoString), "EEE d MMM yyyy 'à' HH:mm", { locale: fr });
    } catch {
        return isoString;
    }
}

export const MissionDetailSheet: React.FC<MissionDetailSheetProps> = ({
    isOpen,
    onClose,
    mission,
    vehicles,
    drivers,
    onEdit,
    onReschedule,
}) => {
    const { user } = useAuth();
    if (!mission) return null;

    const isAdminOrTech = user?.role === 'admin' || user?.role === 'technician';

    const vehicle = vehicles.find((v: any) => v.id === mission.vehiculeId);
    const driver = drivers.find((d: any) => d.id === mission.conducteurId);

    const statusKey = mission.status?.toLowerCase() ?? 'en_attente';
    const statusInfo = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG['en_attente'];
    const prioriteInfo = PRIORITY_CONFIG[mission.priorite_label ?? mission.priorite] ?? null;

    let destinations: string[] = mission.trajet
        ? mission.trajet.split(' --> ').filter(Boolean)
        : mission.lieuDestination
            ? [mission.lieuDestination]
            : [];

    // Skip the first segment if it's the departure point (to avoid duplication)
    if (destinations.length > 0 && destinations[0] === (mission.lieuDepart || 'CAMPUS')) {
        destinations = destinations.slice(1);
    }

    const GENERIC_TITLES = ['autre', 'mission', 'autre type de mission'];
    const cleanTitle = (s?: string) =>
        s && !GENERIC_TITLES.includes(s.trim().toLowerCase()) ? s.trim() : '';

    const displayTitle =
        cleanTitle(mission.titre) ||
        cleanTitle(mission.description) ||
        TYPE_LABELS[mission.type] ||
        mission.type ||
        'Mission sans titre';

    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent
                side="right"
                className="sm:max-w-[420px] overflow-y-auto custom-scrollbar border-l border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-0"
            >
                <SheetHeader className="p-6 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 sticky top-0 z-10">
                    <SheetTitle className="text-lg font-bold leading-tight">
                        Détails de la mission
                    </SheetTitle>
                </SheetHeader>

                <div className="p-5 space-y-5">
                    <div className="flex flex-col items-center text-center space-y-3 pt-2">
                        <div className="h-16 w-16 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shadow">
                            <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                                {displayTitle}
                            </h2>
                            {mission.numeroOm && (
                                <p className="text-xs font-mono text-slate-400 mt-1 uppercase tracking-widest">
                                    OM : {mission.numeroOm}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2 justify-center">
                            <Badge className={cn('px-3 py-1 border-none text-xs font-semibold', statusInfo.bg, statusInfo.color)}>
                                {statusInfo.label}
                            </Badge>
                            {prioriteInfo && (
                                <Badge className={cn('px-3 py-1 border-none text-xs font-semibold', prioriteInfo.color)}>
                                    {prioriteInfo.label}
                                </Badge>
                            )}
                            <Badge variant="outline" className="px-3 py-1 text-xs">
                                {TYPE_LABELS[mission.type] ?? mission.type}
                            </Badge>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Période</h3>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60">
                            <CardContent className="p-4 space-y-3">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <Clock className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Début</p>
                                        <p className="text-sm font-bold capitalize">{formatDateTime(mission.dateDebut)}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <Calendar className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Fin</p>
                                        <p className="text-sm font-bold capitalize">{formatDateTime(mission.dateFin)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Trajet</h3>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60">
                            <CardContent className="p-4">
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-teal-100 dark:bg-teal-900/30 rounded-lg text-teal-600 flex-shrink-0">
                                            <MapPin className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Départ</p>
                                            <p className="text-sm font-bold">{mission.lieuDepart || 'CAMPUS'}</p>
                                        </div>
                                    </div>
                                    {destinations.map((dest: string, i: number) => (
                                        <div key={i} className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-blue-600 flex-shrink-0">
                                                <MapPin className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">
                                                    {destinations.length > 1 ? `Destination ${i + 1}` : 'Destination'}
                                                </p>
                                                <p className="text-sm font-bold">{dest}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Ressources assignées</h3>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60">
                            <CardContent className="p-4 space-y-4">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <Car className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Véhicule</p>
                                        {vehicle ? (
                                            <p className="text-sm font-bold mt-0.5">
                                                {vehicle.marque} {vehicle.modele} ({vehicle.immatriculation})
                                            </p>
                                        ) : <p className="text-sm text-slate-400 italic">Non assigné</p>}
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <User className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Missionnaire(s)</p>
                                        <p className="text-sm font-bold mt-0.5">
                                            {mission.missionnaire || 'Non spécifié'}
                                        </p>
                                        {mission.nombreMissionnaires > 0 && (
                                            <p className="text-[10px] text-slate-500 font-medium">
                                                Nombre : {mission.nombreMissionnaires}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <User className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Conducteur</p>
                                        {driver ? (
                                            <p className="text-sm font-bold mt-0.5">{driver.prenom} {driver.nom}</p>
                                        ) : <p className="text-sm text-slate-400 italic">Non assigné</p>}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {onEdit && (
                        <div className="pt-2">
                            <Button
                                className="w-full h-11 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold rounded-xl shadow-lg transition-transform hover:scale-[1.01]"
                                onClick={() => {
                                    onEdit(mission);
                                    onClose();
                                }}
                            >
                                <Pencil className="mr-2 h-4 w-4" />
                                Modifier la réservation
                            </Button>
                        </div>
                    )}

                    {onReschedule && isAdminOrTech && (
                        <div className="pt-0">
                            <Button
                                variant="outline"
                                className="w-full h-11 border-primary text-primary hover:bg-primary/5 font-bold rounded-xl shadow-sm transition-transform hover:scale-[1.01]"
                                onClick={() => {
                                    onReschedule(mission);
                                    onClose();
                                }}
                            >
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Reporter la mission
                            </Button>
                        </div>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
};
