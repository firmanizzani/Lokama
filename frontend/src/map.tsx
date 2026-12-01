import { MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import mapLand from './map-land.json';
import { api } from './api';
import { Notice } from './app';
import { BrowseLayout, BrowseStatus, BusinessCard, useDirectory } from './discovery';

type Point = {slug:string;name:string;city:string;public_latitude:number;public_longitude:number};

export default function MapPage(){
  const [params]=useSearchParams();
  const [tilesFailed,setTilesFailed]=useState(false);
  const mapNode=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const layer=useRef<L.LayerGroup|null>(null);
  const markers=useRef(new Map<string,L.Marker>());
  const query=params.toString();
  const points=useQuery({queryKey:['discovery','map',query],queryFn:({signal})=>api<Point[]>('/map/businesses?'+query,{signal}).then(r=>r.data)});
  const visible=useDirectory(params);

  useEffect(()=>{
    if(!mapNode.current)return;
    const instance=L.map(mapNode.current,{scrollWheelZoom:false}).setView([-2.55,118.02],5);
    map.current=instance;
    const landPane=instance.createPane('lokama-land');
    landPane.style.zIndex='190';
    L.geoJSON(mapLand as GeoJSON.FeatureCollection,{
      pane:'lokama-land',
      style:{color:'#a5b8ac',weight:1,fillColor:'#e8eedf',fillOpacity:1,interactive:false},
      attribution:'<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>',
    }).addTo(instance);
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
    markers.current.clear();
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
      const marker=L.marker(position,{title:point.name,icon}).bindPopup(content).addTo(layer.current);
      markers.current.set(point.slug,marker);
    }
    if(coords.length)map.current.fitBounds(L.latLngBounds(coords),{padding:[46,46],maxZoom:13});
  },[points.data]);

  return <section className="container section public-map">
    <div className="page-intro"><h1>Peta UMKM</h1><p>Temukan usaha dengan titik perkiraan yang mereka bagikan untuk publik.</p></div>
    <BrowseLayout mode="map">
      <div className="map-layout">
        <div>
          <div className="map-canvas" ref={mapNode} aria-label="Peta lokasi perkiraan UMKM"/>
          {(tilesFailed||points.isError)&&<Notice error>Peta belum dapat dimuat sempurna. Gunakan daftar hasil untuk melihat profil usaha.</Notice>}
          {!points.isPending&&!points.isError&&points.data?.length===0&&<Notice>Belum ada usaha dalam hasil pencarian yang membagikan titik lokasi.</Notice>}
        </div>
        <aside className="map-list"><h2>Hasil pencarian</h2>
          <BrowseStatus loading={visible.isPending} error={visible.error} empty={visible.data?.data.length===0} retry={()=>void visible.refetch()}>
            {visible.data?.data.map(business=><div className="map-shop" key={business.slug}>
              <BusinessCard business={business} illustrated/>
              {points.data?.some(point=>point.slug===business.slug)&&<button type="button" className="text-link map-locate"
                onClick={()=>{markers.current.get(business.slug)?.openPopup();mapNode.current?.scrollIntoView({block:'nearest'});}}>Lihat titik <MapPin size={14} aria-hidden="true"/></button>}
            </div>)}
            <Link className="text-link" to={'/umkm?'+params}>Buka hasil di direktori</Link>
          </BrowseStatus>
        </aside>
      </div>
    </BrowseLayout>
  </section>;
}
