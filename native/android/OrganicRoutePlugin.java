package com.tripme.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Register in the Android host with registerPlugin(OrganicRoutePlugin.class).
@CapacitorPlugin(name = "OrganicRoute")
public class OrganicRoutePlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        try {
            Uri url = Uri.parse(call.getString("route", ""));
            if (!"om".equals(url.getScheme()) || !"route".equals(url.getAuthority()))
                throw new IllegalArgumentException();
            for (String k : new String[]{"sll", "dll"}) {
                String[] pair = url.getQueryParameter(k).split(",");
                if (pair.length != 2 || !(Math.abs(Double.parseDouble(pair[0])) <= 90)
                        || !(Math.abs(Double.parseDouble(pair[1])) <= 180))
                    throw new IllegalArgumentException();
            }
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, url).setPackage("app.organicmaps"));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Install Organic Maps and download the required regions.");
        } catch (RuntimeException e) {
            call.reject("Cannot open this leg in Organic Maps.");
        }
    }
}
