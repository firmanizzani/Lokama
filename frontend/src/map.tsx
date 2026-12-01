import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from './api';
import { Notice } from './app';
import { BrowseStatus, BusinessCard, DiscoverFilters, useDirectory } from './discovery';

type Point = {slug:string;name:string;city:string;public_latitude:number;public_longitude:number};

export default function MapPage(){
  const [params]=useSearchParams();
  const [tilesFailed,setTilesFailed]=useState(false);
  const mapNode=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const layer=useRef<L.LayerGroup|null>(null);
  const query=params.toString();
  const points=useQuery({queryKey:['discovery','map',query],queryFn:({signal})=>api<Point[]>('/map/businesses?'+query,{signal}).then(r=>r.data)});
  const visible=useDirectory(params);

  useEffect(()=>{
    if(!mapNode.current)return;
    const instance=L.map(mapNode.current,{scrollWheelZoom:false}).setView([-2.55,118.02],5);
    map.current=instance;
    const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom:19,
    });
    tiles.on('tileerror',()=>setTilesFailed(true)).addTo(instance);
    layer.current=L.layerGroup().addTo(instance);
    return ()=>{instance.remove();map.current=null;layer.current=null;};
  },[]);

  useEffect(()=>{
    if(!map.current||!layer.current)return;
    layer.current.clearLayers();
    const coords:L.LatLngExpression[]=[];
    for(const point of points.data||[]){
      const position:L.LatLngExpression=[point.public_latitude,point.public_longitude];
      coords.push(position);
      const content=document.createElement('div');
      const name=document.createElement('strong');
      name.textContent=point.name;
      const city=document.createElement('p');
      city.textContent=point.city+' · Lokasi perkiraan';
      const detail=document.createElement('a');
      detail.href='/umkm/'+encodeURIComponent(point.slug);
      detail.textContent='Buka profil usaha';
      content.append(name,city,detail);
      const icon=L.divIcon({className:'map-point',html:'',iconSize:[24,24],iconAnchor:[12,12]});
      L.marker(position,{title:point.name,icon}).bindPopup(content).addTo(layer.current);
    }
    if(coords.length)map.current.fitBounds(L.latLngBounds(coords),{padding:[46,46],maxZoom:13});
  },[points.data]);

  return <section className="container section public-map">
    <div className="page-intro"><h1>Peta UMKM</h1><p>Temukan usaha dengan titik perkiraan yang mereka bagikan untuk publik.</p></div>
    <DiscoverFilters/>
    <div className="map-layout"><div>
      <div className="map-canvas" ref={mapNode} aria-label="Peta lokasi perkiraan UMKM"/>
      {(tilesFailed||points.isError)&&<Notice error>Peta belum dapat dimuat sempurna. Gunakan daftar hasil untuk melihat profil usaha.</Notice>}
      {!points.isPending&&!points.isError&&points.data?.length===0&&<Notice>Belum ada usaha dalam hasil pencarian yang membagikan titik lokasi.</Notice>}
    </div><aside className="map-list"><h2>Hasil pencarian</h2>
      <BrowseStatus loading={visible.isPending} error={visible.error} empty={visible.data?.data.length===0} retry={()=>void visible.refetch()}>
        {visible.data?.data.map(b=><BusinessCard key={b.slug} business={b}/>)}
        <Link className="text-link" to={'/umkm?'+params}>Buka hasil di direktori</Link>
      </BrowseStatus>
    </aside></div>
  </section>;
}
