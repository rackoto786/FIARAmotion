import React, { useMemo, useEffect, useState } from 'react';
import { format, parseISO, differenceInMinutes } from 'date-fns';
import { Clock, MapPin, User, Check, X, Wrench, Coffee, UserCheck } from 'lucide-react';
import { cn } from "@/lib/utils";

interface DayDriverTimelineViewProps {
    selectedDate: string;
    drivers: any[];
    planningItems: any[];
    vehicles: any[];
    typeConfig?: any;
    onEditClick: (item: any) => void;
    onCellClick: (driverId: string, hour: number) => void;
    onDriverClick: (driverId: string) => void;
}

export const DayDriverTimelineView: React.FC<DayDriverTimelineViewProps> = ({
    selectedDate,
    drivers,
    planningItems,
    vehicles,
    typeConfig = {},
    onEditClick,
    onCellClick,
    onDriverClick
}) => {
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        if (selectedDate === format(new Date(), 'yyyy-MM-dd')) {
            const container = document.querySelector('.overflow-x-auto');
            if (container) {
                const minutes = new Date().getHours() * 60 + new Date().getMinutes();
                const percent = minutes / (24 * 60);
                const scrollWidth = container.scrollWidth - 208;
                const targetScroll = (scrollWidth * percent) - (container.clientWidth / 2) + 208;
                container.scrollTo({ left: Math.max(0, targetScroll), behavior: 'smooth' });
            }
        }
    }, [selectedDate]);

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const dayStart = useMemo(() => {
        const [y, m, d] = selectedDate.split('-').map(Number);
        return new Date(y, m - 1, d, 0, 0, 0);
    }, [selectedDate]);
    const dayEnd = useMemo(() => {
        const d = new Date(dayStart);
        d.setHours(23, 59, 59, 999);
        return d;
    }, [dayStart]);

    const currentTimePosition = useMemo(() => {
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        if (selectedDate !== todayStr) return null;
        const minutes = now.getHours() * 60 + now.getMinutes() + (now.getSeconds() / 60);
        return (minutes / (24 * 60)) * 100;
    }, [now, selectedDate]);

    const getItemStyle = (item: any, laneIndex: number) => {
        const start = parseISO(item.dateDebut);
        const end = parseISO(item.dateFin);
        const displayStart = start < dayStart ? dayStart : start;
        const displayEnd = end > dayEnd ? dayEnd : end;
        if (displayStart >= displayEnd) return null;

        const startMinutes = differenceInMinutes(displayStart, dayStart);
        const endMinutes = differenceInMinutes(displayEnd, dayStart);
        const left = (startMinutes / (24 * 60)) * 100;
        const width = ((endMinutes - startMinutes) / (24 * 60)) * 100;
        const top = laneIndex * 60 + 8;

        return {
            left: `${left}%`,
            width: `${width}%`,
            top: `${top}px`,
        };
    };

    const getStatusColor = (item: any) => {
        if (item.type === 'maintenance') return {
            bg: "bg-red-500/10",
            border: "border-red-500/50",
            text: "text-red-400",
            glow: "bg-red-500",
            gradient: "linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(239, 68, 68, 0) 100%)"
        };
        if (item.type === 'pause') return {
            bg: "bg-amber-500/10",
            border: "border-amber-500/50",
            text: "text-amber-400",
            glow: "bg-amber-500",
            gradient: "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0) 100%)"
        };

        const isEnCours = item.dateDebut <= new Date().toISOString() && item.dateFin >= new Date().toISOString();
        if (isEnCours) return {
            bg: "bg-blue-500/30",
            border: "border-blue-500/50",
            text: "text-blue-400",
            glow: "bg-blue-500",
            gradient: "linear-gradient(135deg, rgba(59, 130, 246, 0.4) 0%, rgba(59, 130, 246, 0) 100%)"
        };

        return {
            bg: "bg-indigo-500/30",
            border: "border-indigo-500/50",
            text: "text-indigo-400",
            glow: "bg-indigo-500",
            gradient: "linear-gradient(135deg, rgba(99, 102, 241, 0.4) 0%, rgba(99, 102, 241, 0) 100%)"
        };
    };

    const getTypeIcon = (type: string) => {
        const config = typeConfig[type];
        if (config?.icon) {
            const Icon = config.icon;
            return <Icon className="h-3 w-3 shrink-0" />;
        }
        switch (type) {
            case 'maintenance': return <Wrench className="h-3 w-3 shrink-0" />;
            case 'pause': return <Coffee className="h-3 w-3 shrink-0" />;
            default: return null;
        }
    };

    const getLabel = (item: any) => {
        const vehicle = vehicles.find(v => v.id === item.vehiculeId);
        const autoInfo = vehicle ? `${vehicle.marque} ${vehicle.modele}` : '';
        if (item.type === 'pause') return 'Pause';
        return item.titre || item.description || autoInfo || 'Mission';
    };

    const getLanesMap = useMemo(() => {
        const map = new Map();
        drivers.forEach(driver => {
            const items = planningItems
                .filter(p => {
                    if (String(p.conducteurId) !== String(driver.id)) return false;
                    const itemStartDate = p.dateDebut.split('T')[0];
                    const itemEndDate = p.dateFin.split('T')[0];
                    const isVisibleOnDate = selectedDate >= itemStartDate && selectedDate <= itemEndDate;
                    if (!isVisibleOnDate) return false;
                    const itemStart = parseISO(p.dateDebut);
                    const itemEnd = parseISO(p.dateFin);
                    return !isNaN(itemStart.getTime()) && !isNaN(itemEnd.getTime()) && itemStart < itemEnd;
                })
                .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));

            const lanes: any[][] = [];
            const itemsWithLanes = items.map(item => {
                let laneIndex = lanes.findIndex(lane => {
                    const lastItemInLane = lane[lane.length - 1];
                    return differenceInMinutes(parseISO(item.dateDebut), parseISO(lastItemInLane.dateFin)) >= 0;
                });

                if (laneIndex === -1) {
                    lanes.push([item]);
                    laneIndex = lanes.length - 1;
                } else {
                    lanes[laneIndex].push(item);
                }
                return { ...item, laneIndex };
            });

            map.set(driver.id, { itemsWithLanes, totalLanes: Math.max(lanes.length, 1) });
        });
        return map;
    }, [drivers, planningItems, selectedDate]);

    return (
        <div className="flex flex-col w-full bg-white dark:bg-zinc-950 text-slate-600 dark:text-slate-300 rounded-xl overflow-hidden shadow-xl border border-slate-200 dark:border-zinc-800 select-none">
            <div className="overflow-x-auto custom-scrollbar">
                <div className="min-w-[1400px]">
                    {/* Header */}
                    <div className="flex border-b border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 backdrop-blur-md sticky top-0 z-40">
                        <div className="w-64 p-4 font-black text-[10px] uppercase tracking-widest text-slate-400 border-r border-slate-200 dark:border-zinc-800 flex items-center sticky left-0 z-50 bg-slate-50 dark:bg-zinc-900">
                            Chauffeur
                        </div>
                        <div className="flex-1 flex relative">
                            {hours.map((hour) => (
                                <div key={hour} className="flex-1 text-center py-4 text-[9px] font-bold text-slate-500 border-r border-slate-200 dark:border-zinc-800/30 last:border-r-0">
                                    {hour.toString().padStart(2, '0')}:00
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Body */}
                    <div className="relative bg-white dark:bg-zinc-950 overflow-y-auto max-h-[650px] custom-scrollbar">
                        <div className="min-h-full relative flex flex-col">
                            {drivers.map((driver) => {
                                const { itemsWithLanes, totalLanes } = getLanesMap.get(driver.id) || { itemsWithLanes: [], totalLanes: 1 };
                                const rowHeight = Math.max(totalLanes * 60 + 20, 100);

                                return (
                                    <div key={driver.id} className="flex border-b border-slate-100 dark:border-zinc-900/50 hover:bg-slate-50 dark:hover:bg-zinc-900/20 transition-colors relative" style={{ height: `${rowHeight}px` }}>
                                        {/* Driver Info */}
                                        <div
                                            className="w-64 p-4 border-r border-slate-200 dark:border-zinc-800 flex items-center gap-3 bg-white dark:bg-zinc-950 z-20 shrink-0 sticky left-0 shadow-[4px_0_15px_rgba(0,0,0,0.05)] h-full cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors"
                                            onClick={() => onDriverClick(driver.id)}
                                        >
                                            <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                                                <User className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{driver.prenom} {driver.nom}</span>
                                                <span className="text-[10px] text-slate-500 truncate">{driver.telephone}</span>
                                                <span className="text-[9px] text-blue-500 dark:text-blue-400 font-bold uppercase tracking-tighter truncate mt-0.5">Permis: {driver.permis}</span>
                                            </div>
                                        </div>

                                        {/* Timeline */}
                                        <div className="flex-1 flex relative items-start h-full pt-2">
                                            {hours.map((hour) => (
                                                <div
                                                    key={hour}
                                                    className="flex-1 h-full border-r border-slate-100 dark:border-zinc-900/30 cursor-pointer hover:bg-blue-500/[0.02] transition-colors"
                                                    onClick={() => onCellClick(driver.id, hour)}
                                                />
                                            ))}

                                            <div className="absolute inset-0 pointer-events-none">
                                                <div className="relative w-full h-full pointer-events-auto">
                                                    {itemsWithLanes.map((item: any) => {
                                                        const style = getItemStyle(item, item.laneIndex) as any;
                                                        if (!style) return null;
                                                        const config = getStatusColor(item);
                                                        const vehicle = vehicles.find(v => v.id === item.vehiculeId);

                                                        return (
                                                            <div
                                                                key={item.id}
                                                                style={{
                                                                    ...style,
                                                                    height: '48px',
                                                                    background: config.gradient
                                                                }}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    onEditClick(item);
                                                                }}
                                                                className={cn(
                                                                    "absolute rounded-xl border shadow-lg backdrop-blur-md flex flex-col justify-center transition-all hover:scale-[1.01] hover:z-30 cursor-pointer overflow-hidden group/item p-3",
                                                                    config.bg,
                                                                    config.border
                                                                )}
                                                                title={`${item.titre || 'Mission'}\nVéhicule: ${vehicle ? vehicle.marque : 'N/A'}\nLieu: ${item.lieuDestination || 'N/A'}\nDemandé par: ${item.createdByName || 'Système'}`}
                                                            >
                                                                <div className={cn("absolute left-0 top-0 bottom-0 w-1", config.glow)} />

                                                                <div className="flex items-center gap-2 mb-0.5 overflow-hidden">
                                                                    <span className={cn("font-black text-[10px] truncate tracking-tight uppercase", config.text)}>
                                                                        {item.type === 'pause' ? 'PAUSE' : 'EN MISSION'}
                                                                    </span>
                                                                    <span className="text-[9px] opacity-40 font-bold">{format(parseISO(item.dateDebut), 'HH:mm')} - {format(parseISO(item.dateFin), 'HH:mm')}</span>
                                                                </div>

                                                                <div className="flex flex-col gap-0.5 mt-0.5">
                                                                    <span className="text-[10px] font-bold dark:text-slate-200 truncate leading-none">
                                                                        {getLabel(item)}
                                                                    </span>
                                                                    {vehicle && (
                                                                        <div className="flex items-center gap-1 opacity-60">
                                                                            <Clock className="w-2.5 h-2.5" />
                                                                            <span className="text-[9px] truncate">{vehicle.marque} {vehicle.modele} • {item.lieuDestination || 'Ville'}</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {currentTimePosition !== null && (
                                <div className="absolute top-0 bottom-0 right-0 left-64 pointer-events-none z-50">
                                    <div
                                        className="absolute top-0 bottom-0 w-0.5 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                                        style={{ left: `${currentTimePosition}%` }}
                                    >
                                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg whitespace-nowrap">
                                            {format(now, 'HH:mm:ss')}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
                .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; }
            `}</style>
        </div>
    );
};
